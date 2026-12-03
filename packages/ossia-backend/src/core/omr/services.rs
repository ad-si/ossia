use crate::{AppError, ErrorCode, Result};
use ossia_types::{AudiverisLanguage, OssiaOmrProvider, UiPreferences};
use serde::Serialize;
use std::path::{Path, PathBuf};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ModelService {
    id: &'static str,
    name: &'static str,
    location: &'static str,
    capabilities: Vec<ModelCapability>,
    ready: bool,
    status: &'static str,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ModelCapability {
    id: &'static str,
    formats: Vec<&'static str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    languages: Option<Vec<&'static str>>,
}

pub(crate) fn executable(home: &Path) -> Option<PathBuf> {
    #[cfg(target_os = "macos")]
    {
        let path = home.join("omr/audiveris/5.11.0/Audiveris.app/Contents/MacOS/Audiveris");
        path.is_file().then_some(path)
    }
    #[cfg(all(target_os = "windows", target_arch = "x86_64"))]
    {
        fn find(dir: &Path) -> Option<PathBuf> {
            for entry in std::fs::read_dir(dir).ok()?.flatten() {
                let kind = entry.file_type().ok()?;
                let path = entry.path();
                if kind.is_file() && entry.file_name().eq_ignore_ascii_case("Audiveris.exe") {
                    return Some(path);
                }
                if kind.is_dir() {
                    if let Some(found) = find(&path) {
                        return Some(found);
                    }
                }
            }
            None
        }
        find(&home.join("omr/audiveris/5.11.0"))
    }
    #[cfg(not(any(
        target_os = "macos",
        all(target_os = "windows", target_arch = "x86_64")
    )))]
    {
        let _ = home;
        None
    }
}

pub(crate) fn languages(home: &Path, preferences: &UiPreferences) -> Vec<&'static str> {
    preferences
        .audiveris_languages
        .iter()
        .filter_map(|language| {
            let (name, size) = match language {
                AudiverisLanguage::Eng => ("eng", 23_466_654),
                AudiverisLanguage::ChiSim => ("chi_sim", 44_366_093),
            };
            std::fs::metadata(
                home.join("omr/tessdata")
                    .join(format!("{name}.traineddata")),
            )
            .is_ok_and(|m| m.is_file() && m.len() == size)
            .then_some(name)
        })
        .collect()
}

pub(crate) fn list(home: &Path) -> Result<Vec<ModelService>> {
    let preferences = crate::preferences::load(home)?;
    let mut services = Vec::new();
    if preferences.audiveris_enabled {
        let installed = executable(home).is_some();
        services.push(ModelService {
            id: "audiveris",
            name: "Audiveris",
            location: "local",
            capabilities: vec![ModelCapability {
                id: "score_recognition",
                formats: vec!["pdf", "png", "jpeg", "tiff"],
                languages: Some(languages(home, &preferences)),
            }],
            ready: installed,
            status: if installed {
                "installed"
            } else {
                "not-installed"
            },
        });
    }
    if preferences.ossia_omr_enabled() {
        let (id, name) = match preferences.ossia_omr_provider {
            OssiaOmrProvider::Ossia => ("ossia", "Ossia OMR"),
            OssiaOmrProvider::Custom => ("custom", "Custom OMR"),
        };
        let configured = super::config::OssiaOmrConfig::from_preferences(&preferences).is_ok();
        services.push(ModelService {
            id,
            name,
            location: "remote",
            capabilities: vec![ModelCapability {
                id: "score_recognition",
                formats: vec!["pdf", "png", "jpeg", "tiff"],
                languages: None,
            }],
            ready: configured,
            status: if configured {
                "configured"
            } else {
                "configuration-invalid"
            },
        });
    }
    Ok(services)
}

pub(crate) fn select(home: &Path, requested: Option<&str>) -> Result<String> {
    let services: Vec<_> = list(home)?
        .into_iter()
        .filter(|service| {
            service
                .capabilities
                .iter()
                .any(|capability| capability.id == "score_recognition")
        })
        .collect();
    match requested {
        Some(id) => services
            .iter()
            .find(|service| service.id == id)
            .map(|service| service.id.to_string())
            .ok_or_else(|| {
                AppError::new(
                    ErrorCode::OmrConfigurationInvalid,
                    format!("Model service '{id}' is not enabled for score recognition"),
                )
            }),
        None if services.is_empty() => Err(AppError::new(
            ErrorCode::OmrNotConfigured,
            "No score recognition service is enabled",
        )),
        None if services.len() == 1 => Ok(services[0].id.to_string()),
        None => Err(AppError {
            code: ErrorCode::OmrConfigurationInvalid,
            message: "Choose a model service for score recognition".into(),
            detail: Some(
                serde_json::json!({"reason":"model-service-required", "services": services.iter().map(|s| s.id).collect::<Vec<_>>() }),
            ),
        }),
    }
}

/// Bind queued remote operations to the address and key selected at submission.
pub(crate) fn fingerprint(home: &Path, service: &str) -> Result<Option<ossia_types::ContentHash>> {
    if service == "audiveris" {
        return Ok(None);
    }
    let preferences = crate::preferences::load(home)?;
    fingerprint_preferences(&preferences, service)
}

pub(super) fn fingerprint_preferences(
    preferences: &UiPreferences,
    service: &str,
) -> Result<Option<ossia_types::ContentHash>> {
    let (url, token) = match service {
        "ossia" => (None, preferences.ossia_omr_token.as_deref()),
        "custom" => (
            preferences.ossia_omr_url.as_deref(),
            preferences.ossia_omr_custom_token.as_deref(),
        ),
        _ => return Err(crate::invalid("unknown model service")),
    };
    let bytes = serde_json::to_vec(&(service, url, token)).map_err(crate::storage)?;
    Ok(Some(ossia_types::ContentHash::of(&bytes)))
}
