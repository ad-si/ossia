#![cfg_attr(
    all(not(debug_assertions), feature = "gui"),
    windows_subsystem = "windows"
)]

fn main() {
    let args = ossia_backend::cli::arguments();
    if let Ok(home) = ossia_backend::server::resolve_home(args.home.clone()) {
        let role = match args.command.as_ref() {
            Some(ossia_backend::cli::Command::Serve) => "backend",
            Some(ossia_backend::cli::Command::Mcp) => "mcp",
            Some(_) => "cli",
            None => "desktop",
        };
        ossia_backend::diagnostics::init(&home, role);
    }
    if args.command.is_some() {
        let code = ossia_backend::cli::entry(args).unwrap_or(1);
        ossia_backend::diagnostics::flush();
        std::process::exit(code);
    }
    #[cfg(feature = "gui")]
    ossia_desktop_lib::run(args.config(), !args.no_main_window);
    ossia_backend::diagnostics::flush();
    #[cfg(not(feature = "gui"))]
    {
        eprintln!("GUI feature disabled; use serve, mcp or another CLI command");
        std::process::exit(1);
    }
}
