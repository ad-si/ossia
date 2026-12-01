use std::{
    env, fs,
    path::{Component, Path, PathBuf},
};

fn image(root: &Path, value: &toml::Value) {
    let path = value
        .as_str()
        .expect("demonstration image must be a string");
    let relative = Path::new(path);
    assert!(
        relative
            .components()
            .all(|part| matches!(part, Component::Normal(_)))
            && relative.extension().is_some_and(|ext| ext == "webp")
            && root.join(relative).is_file(),
        "Missing or invalid demonstration image: {path}"
    );
}

fn main() {
    let root = Path::new("resources/skills");
    println!("cargo:rerun-if-changed={}", root.display());
    let content = fs::read_to_string(root.join("index.toml")).expect("read built-in skill index");
    let index: toml::Value = toml::from_str(&content).expect("parse built-in skill index");
    for group in index["groups"].as_array().expect("skill groups") {
        for skill in group["skills"].as_array().expect("skills") {
            if let Some(value) = skill.get("initialScore") {
                image(root, value);
            }
            if let Some(values) = skill
                .get("attachmentPreview")
                .and_then(toml::Value::as_array)
            {
                for value in values {
                    image(root, value);
                }
            }
            for turn in skill["turns"].as_array().expect("demonstration turns") {
                for key in ["scoreImage", "image", "promptImage"] {
                    if let Some(value) = turn.get(key) {
                        image(root, value);
                    }
                }
                if let Some(previews) = turn.get("filePreviews").and_then(toml::Value::as_array) {
                    for preview in previews {
                        for value in preview["pages"].as_array().expect("preview pages") {
                            image(root, value);
                        }
                    }
                }
            }
        }
    }
    let output = PathBuf::from(env::var_os("OUT_DIR").expect("OUT_DIR")).join("builtin-skills");
    if output.exists() {
        fs::remove_dir_all(&output).expect("clear built-in skill output");
    }
    fs::create_dir_all(&output).expect("create built-in skill output");
    for entry in fs::read_dir(root).expect("read built-in skills") {
        let entry = entry.expect("read built-in skill");
        if !entry.file_type().expect("skill type").is_dir() {
            continue;
        }
        let name = entry.file_name();
        let source = entry.path();
        assert!(
            source.join("assets/result.webp").is_file(),
            "Missing built-in skill image: {}",
            source.display()
        );
        let destination = output.join(name);
        fs::create_dir_all(&destination).expect("create skill output");
        for filename in ["SKILL.md", "SKILL.zh-CN.md"] {
            fs::copy(source.join(filename), destination.join(filename))
                .expect("copy built-in skill instructions");
        }
    }
}
