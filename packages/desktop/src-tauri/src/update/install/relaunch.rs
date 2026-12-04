//! Relaunch the application after an update.

use super::super::Result;
use std::{path::Path, process::Command};

pub fn relaunch(exe: &Path, home: &Path) -> Result<()> {
    let logs = home.join("logs");
    std::fs::create_dir_all(&logs)?;
    let log = logs.join("relaunch.log");
    let args = std::env::args_os().skip(1).collect::<Vec<_>>();
    let script = super::relaunch_script(exe, std::process::id(), &log, &args);
    Command::new("/bin/sh").arg("-c").arg(script).spawn()?;
    Ok(())
}
