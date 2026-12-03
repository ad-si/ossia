//! HTTP API for Ossia model services.
mod config;
mod omr;

pub use config::Config;
use ossia_types::{AppError, ErrorCode};

type Result<T> = std::result::Result<T, AppError>;

/// Run the API until it receives a shutdown signal.
pub async fn serve(config: Config) -> Result<()> {
    let running = omr::start(&config)?;
    let listener = match tokio::net::TcpListener::bind(config.listen).await {
        Ok(listener) => listener,
        Err(error) => {
            running.stop();
            return Err(AppError::new(
                ErrorCode::RuntimeUnavailable,
                format!("cannot bind {}: {error}", config.listen),
            ));
        }
    };
    println!(
        "ossia-api {} listening on {}",
        env!("CARGO_PKG_VERSION"),
        config.listen
    );
    let result = axum::serve(listener, router(running.app.clone()))
        .with_graceful_shutdown(shutdown_signal())
        .await;
    running.stop();
    result.map_err(|error| {
        AppError::new(
            ErrorCode::RuntimeUnavailable,
            format!("API HTTP service failed: {error}"),
        )
    })
}

fn router(omr: axum::Router) -> axum::Router {
    axum::Router::new()
        .route(
            "/v1/health",
            axum::routing::get(|| async {
                axum::Json(
                    serde_json::json!({"ok": true, "serviceVersion": env!("CARGO_PKG_VERSION")}),
                )
            }),
        )
        .merge(omr)
}

async fn shutdown_signal() {
    #[cfg(unix)]
    {
        use tokio::signal::unix::{signal, SignalKind};
        let mut terminate = signal(SignalKind::terminate()).expect("install SIGTERM handler");
        tokio::select! { _ = tokio::signal::ctrl_c() => {}, _ = terminate.recv() => {} }
    }
    #[cfg(not(unix))]
    {
        let _ = tokio::signal::ctrl_c().await;
    }
}
