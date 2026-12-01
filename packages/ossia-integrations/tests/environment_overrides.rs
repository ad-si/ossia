use ossia_integrations::HostPaths;

#[test]
fn agent_path_environment_variables_do_not_override_discovery() {
    let root = tempfile::tempdir().unwrap();
    let app = root.path().join("WorkBuddy.app");
    for variable in ["OSSIA_CODEX_BIN", "OSSIA_DSH_BIN", "OSSIA_WORKBUDDY_APP"] {
        std::env::set_var(variable, &app);
    }

    let paths = HostPaths::detected();
    assert!(paths.codex_bin.is_none());
    assert!(paths.dsh_bin.is_none());
    assert!(!paths.workbuddy_apps.contains(&app));
}
