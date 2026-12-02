use super::*;

#[test]
fn install_roots_include_the_real_user_local_app_data() {
    let home = dirs::home_dir().unwrap();

    assert!(program_files("DeepSeek Harness")
        .contains(&home.join("AppData/Local/Programs/DeepSeek Harness")));
}
