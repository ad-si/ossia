use ossia_backend::{AppError, ErrorCode, Result};
use ossia_types::{AudiverisLanguage, AudiverisLanguageStatus};
use sha2::{Digest, Sha256};
use std::{
    collections::HashMap,
    fs,
    io::Write,
    path::{Path, PathBuf},
    sync::{Arc, Mutex},
    time::Duration,
};

const LANGUAGES: [AudiverisLanguage; 2] = [AudiverisLanguage::Eng, AudiverisLanguage::ChiSim];

fn metadata(language: AudiverisLanguage) -> (&'static str, u64, &'static str) {
    match language {
        AudiverisLanguage::Eng => (
            "eng",
            23_466_654,
            "daa0c97d651c19fba3b25e81317cd697e9908c8208090c94c3905381c23fc047",
        ),
        AudiverisLanguage::ChiSim => (
            "chi_sim",
            44_366_093,
            "fc05d89ab31d8b4e226910f16a8bcbf78e43bae3e2580bb5feefd052efdab363",
        ),
    }
}

fn path(home: &Path, language: AudiverisLanguage) -> PathBuf {
    home.join("omr/tessdata")
        .join(format!("{}.traineddata", metadata(language).0))
}

fn installed(home: &Path, language: AudiverisLanguage) -> bool {
    fs::metadata(path(home, language))
        .is_ok_and(|file| file.is_file() && file.len() == metadata(language).1)
}

#[derive(Default)]
struct Task {
    generation: u64,
    cancel: Option<tokio::sync::watch::Sender<bool>>,
    downloading: bool,
    progress: u8,
    error: Option<String>,
}

#[derive(Clone, Default)]
pub(crate) struct AudiverisLanguageManager {
    tasks: Arc<Mutex<HashMap<AudiverisLanguage, Task>>>,
}

impl AudiverisLanguageManager {
    pub fn status(
        &self,
        home: &Path,
        selected: &[AudiverisLanguage],
    ) -> Vec<AudiverisLanguageStatus> {
        let tasks = self.tasks.lock().unwrap_or_else(|error| error.into_inner());
        LANGUAGES
            .into_iter()
            .map(|language| {
                let task = tasks.get(&language);
                AudiverisLanguageStatus {
                    language,
                    enabled: selected.contains(&language),
                    installed: installed(home, language),
                    downloading: task.is_some_and(|task| task.downloading),
                    progress: task.map_or(0, |task| task.progress),
                    error: task.and_then(|task| task.error.clone()),
                }
            })
            .collect()
    }

    pub fn set_enabled(&self, home: PathBuf, language: AudiverisLanguage, enabled: bool) {
        let mut tasks = self.tasks.lock().unwrap_or_else(|error| error.into_inner());
        let task = tasks.entry(language).or_default();
        if let Some(cancel) = task.cancel.take() {
            let _ = cancel.send(true);
        }
        task.generation += 1;
        task.downloading = false;
        task.progress = 0;
        task.error = None;
        if !enabled || installed(&home, language) {
            return;
        }
        let generation = task.generation;
        let (cancel, receiver) = tokio::sync::watch::channel(false);
        task.cancel = Some(cancel);
        task.downloading = true;
        let tasks = self.tasks.clone();
        tauri::async_runtime::spawn(async move {
            let result = download(&home, language, receiver, tasks.clone(), generation).await;
            let mut tasks = tasks.lock().unwrap_or_else(|error| error.into_inner());
            let task = tasks.get_mut(&language).expect("language task exists");
            if task.generation == generation {
                task.downloading = false;
                task.cancel = None;
                task.error = result.err().map(|error| error.message);
            }
        });
    }
}

async fn download(
    home: &Path,
    language: AudiverisLanguage,
    mut cancelled: tokio::sync::watch::Receiver<bool>,
    tasks: Arc<Mutex<HashMap<AudiverisLanguage, Task>>>,
    generation: u64,
) -> Result<()> {
    if *cancelled.borrow() {
        return Err(failure("Language download cancelled"));
    }
    let (code, total, expected) = metadata(language);
    let directory = home.join("omr/tessdata");
    fs::create_dir_all(&directory).map_err(failure)?;
    let mut temporary = tempfile::Builder::new()
        .prefix(".language-")
        .tempfile_in(&directory)
        .map_err(failure)?;
    let url = format!(
        "https://raw.githubusercontent.com/tesseract-ocr/tessdata/4.1.0/{code}.traineddata"
    );
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(600))
        .build()
        .map_err(failure)?;
    let mut response = tokio::select! {
        response = client.get(url).send() => response.map_err(failure)?.error_for_status().map_err(failure)?,
        _ = cancelled.changed() => return Err(failure("Language download cancelled")),
    };
    let mut hash = Sha256::new();
    let mut size = 0u64;
    loop {
        let chunk = tokio::select! {
            chunk = response.chunk() => chunk.map_err(failure)?,
            _ = cancelled.changed() => return Err(failure("Language download cancelled")),
        };
        let Some(chunk) = chunk else {
            break;
        };
        size += chunk.len() as u64;
        if size > total {
            return Err(failure("Language data exceeds expected size"));
        }
        hash.update(&chunk);
        temporary.write_all(&chunk).map_err(failure)?;
        let mut tasks = tasks.lock().unwrap_or_else(|error| error.into_inner());
        if let Some(task) = tasks
            .get_mut(&language)
            .filter(|task| task.generation == generation)
        {
            task.progress = (size * 100 / total).min(100) as u8;
        }
    }
    let actual: String = hash
        .finalize()
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect();
    if size != total || actual != expected {
        return Err(failure("Language data checksum mismatch"));
    }
    let tasks = tasks.lock().unwrap_or_else(|error| error.into_inner());
    if *cancelled.borrow()
        || tasks
            .get(&language)
            .is_none_or(|task| task.generation != generation)
    {
        return Err(failure("Language download cancelled"));
    }
    temporary.persist(path(home, language)).map_err(failure)?;
    Ok(())
}

fn failure(error: impl std::fmt::Display) -> AppError {
    AppError::new(ErrorCode::RuntimeUnavailable, error.to_string())
}

#[cfg(test)]
#[path = "../tests/unit/audiveris_languages.rs"]
mod tests;
