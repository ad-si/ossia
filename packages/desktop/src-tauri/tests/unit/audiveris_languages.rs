use super::*;

#[test]
fn status_tracks_enabled_and_existing_files_independently() {
    let home = tempfile::tempdir().unwrap();
    let manager = AudiverisLanguageManager::default();
    let states = manager.status(home.path(), &[AudiverisLanguage::Eng]);
    assert!(states[0].enabled);
    assert!(!states[0].installed);
    assert!(!states[1].enabled);
}

#[tokio::test]
async fn cancelled_download_does_not_create_language_data() {
    let home = tempfile::tempdir().unwrap();
    let (cancel, receiver) = tokio::sync::watch::channel(false);
    cancel.send(true).unwrap();
    let tasks = Arc::new(Mutex::new(HashMap::new()));
    assert!(
        download(home.path(), AudiverisLanguage::Eng, receiver, tasks, 0)
            .await
            .is_err()
    );
    assert!(!installed(home.path(), AudiverisLanguage::Eng));
}

#[tokio::test]
#[ignore = "downloads upstream OCR language data"]
async fn downloads_and_checks_both_languages() {
    let home = tempfile::tempdir().unwrap();
    let tasks = Arc::new(Mutex::new(HashMap::new()));
    for language in LANGUAGES {
        tasks.lock().unwrap().insert(language, Task::default());
        let (_cancel, receiver) = tokio::sync::watch::channel(false);
        download(home.path(), language, receiver, tasks.clone(), 0)
            .await
            .unwrap();
        assert!(installed(home.path(), language));
    }
}
