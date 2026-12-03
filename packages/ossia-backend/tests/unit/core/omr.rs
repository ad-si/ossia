use super::{config::OssiaOmrConfig, retain_musicxml};
use crate::{OssiaOmrProvider, UiPreferences, OSSIA_OMR_URL};

#[test]
fn retains_omr_musicxml_by_input_hash() {
    let home = tempfile::tempdir().unwrap();
    let path = retain_musicxml(home.path(), b"pdf", b"<score-partwise/>").unwrap();
    assert!(path.starts_with(home.path().join("imports/omr")));
    assert_eq!(std::fs::read(path).unwrap(), b"<score-partwise/>");
}

#[test]
fn ossia_service_uses_the_fixed_endpoint_and_ossia_key() {
    let preferences = UiPreferences {
        ossia_omr_provider: OssiaOmrProvider::Ossia,
        ossia_omr_token: Some("ossia-key".into()),
        ossia_omr_enabled: Some(true),
        ..UiPreferences::default()
    };
    let config = OssiaOmrConfig::from_preferences(&preferences).unwrap();
    assert_eq!(config.url, OSSIA_OMR_URL);
    assert_eq!(config.token, "ossia-key");
}

#[test]
fn custom_service_uses_its_own_url_and_key() {
    let preferences = UiPreferences {
        ossia_omr_provider: OssiaOmrProvider::Custom,
        ossia_omr_url: Some("https://omr.example.com/omr".into()),
        ossia_omr_custom_token: Some("custom-key".into()),
        ossia_omr_enabled: Some(true),
        ..UiPreferences::default()
    };
    let config = OssiaOmrConfig::from_preferences(&preferences).unwrap();
    assert_eq!(config.url, "https://omr.example.com/omr");
    assert_eq!(config.token, "custom-key");
}

#[test]
fn custom_service_requires_a_url_and_key() {
    let preferences = UiPreferences {
        ossia_omr_provider: OssiaOmrProvider::Custom,
        ..UiPreferences::default()
    };
    assert!(OssiaOmrConfig::from_preferences(&preferences).is_err());
}

#[test]
fn disabled_and_incomplete_omr_have_distinct_errors() {
    use ossia_types::ErrorCode;
    let preferences = UiPreferences::default();
    assert_eq!(
        OssiaOmrConfig::from_preferences(&preferences)
            .err()
            .unwrap()
            .code,
        ErrorCode::OmrNotConfigured
    );
    let preferences = UiPreferences {
        ossia_omr_enabled: Some(true),
        ossia_omr_provider: OssiaOmrProvider::Ossia,
        ..preferences
    };
    let error = OssiaOmrConfig::from_preferences(&preferences)
        .err()
        .unwrap();
    assert_eq!(error.code, ErrorCode::OmrConfigurationInvalid);
    assert_eq!(error.message, "Remote OMR token is not configured");
    let preferences = UiPreferences {
        ossia_omr_provider: OssiaOmrProvider::Custom,
        ..preferences
    };
    let error = OssiaOmrConfig::from_preferences(&preferences)
        .err()
        .unwrap();
    assert_eq!(error.code, ErrorCode::OmrConfigurationInvalid);
    assert_eq!(error.message, "Custom remote OMR URL is not configured");
}

#[test]
fn legacy_omr_preferences_preserve_existing_service_choices() {
    let default = UiPreferences {
        ossia_omr_enabled: None,
        ossia_omr_provider: OssiaOmrProvider::Ossia,
        ..UiPreferences::default()
    };
    assert!(!default.ossia_omr_enabled());
    let built_in = UiPreferences {
        ossia_omr_token: Some("key".into()),
        ..default.clone()
    };
    assert!(built_in.ossia_omr_enabled());
    let custom = UiPreferences {
        ossia_omr_provider: OssiaOmrProvider::Custom,
        ..default
    };
    assert!(custom.ossia_omr_enabled());
    let disabled = UiPreferences {
        ossia_omr_enabled: Some(false),
        ..built_in
    };
    assert!(!disabled.ossia_omr_enabled());
    assert_eq!(
        OssiaOmrConfig::from_preferences(&disabled)
            .err()
            .unwrap()
            .code,
        ossia_types::ErrorCode::OmrNotConfigured
    );
}

#[test]
fn transcribe_reads_persisted_enabled_state_before_network_access() {
    use ossia_engine::RunContext;
    use ossia_types::{ErrorCode, OmrSourceFormat};
    let home = tempfile::tempdir().unwrap();
    let mut preferences = UiPreferences {
        ossia_omr_enabled: Some(false),
        ossia_omr_provider: OssiaOmrProvider::Ossia,
        ossia_omr_token: Some("saved-key".into()),
        ..UiPreferences::default()
    };
    crate::preferences::save(home.path(), &preferences).unwrap();
    let error = super::transcribe(
        home.path(),
        OmrSourceFormat::Pdf,
        b"%PDF",
        &RunContext::default(),
    )
    .unwrap_err();
    assert_eq!(error.code, ErrorCode::OmrNotConfigured);
    preferences.ossia_omr_enabled = Some(true);
    preferences.ossia_omr_token = None;
    crate::preferences::save(home.path(), &preferences).unwrap();
    let error = super::transcribe(
        home.path(),
        OmrSourceFormat::Pdf,
        b"%PDF",
        &RunContext::default(),
    )
    .unwrap_err();
    assert_eq!(error.code, ErrorCode::OmrConfigurationInvalid);
    assert_eq!(
        serde_json::to_value(error).unwrap()["code"],
        "omr-configuration-invalid"
    );
}
