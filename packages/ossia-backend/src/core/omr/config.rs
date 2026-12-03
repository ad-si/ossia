use crate::{AppError, ErrorCode, OssiaOmrProvider, Result, UiPreferences, OSSIA_OMR_URL};

#[derive(Clone)]
pub(crate) struct OssiaOmrConfig {
    pub url: String,
    pub token: String,
}

impl OssiaOmrConfig {
    pub fn from_preferences(preferences: &UiPreferences) -> Result<Self> {
        if !preferences.ossia_omr_enabled() {
            return Err(AppError::new(
                ErrorCode::OmrNotConfigured,
                "Remote OMR is not enabled",
            ));
        }
        let invalid = |message: String| AppError::new(ErrorCode::OmrConfigurationInvalid, message);
        let (url, token) = match preferences.ossia_omr_provider {
            OssiaOmrProvider::Ossia => (
                OSSIA_OMR_URL.to_string(),
                preferences.ossia_omr_token.as_deref(),
            ),
            OssiaOmrProvider::Custom => {
                let url = preferences
                    .ossia_omr_url
                    .as_deref()
                    .ok_or_else(|| invalid("Custom remote OMR URL is not configured".into()))?;
                (
                    crate::preferences::validate_ossia_omr_url(url)
                        .map_err(|e| invalid(e.message))?,
                    preferences.ossia_omr_custom_token.as_deref(),
                )
            }
        };
        let token = token.ok_or_else(|| invalid("Remote OMR token is not configured".into()))?;
        let token =
            crate::preferences::normalize_ossia_omr_token(token).map_err(|e| invalid(e.message))?;
        Ok(Self { url, token })
    }
}
