//! Release asset selected for this machine.

use super::github::PackageKind;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Target {
    pub kind: PackageKind,
    pub arch: &'static str,
}

impl Target {
    pub fn asset_name(self) -> String {
        let platform = match self.kind {
            PackageKind::MacApp => "darwin",
            PackageKind::WindowsSetup => "windows",
        };
        format!("ossia-{platform}-{}{}", self.arch, self.kind.suffix())
    }

    pub fn feed_slug(self) -> &'static str {
        match (self.kind, self.arch) {
            (PackageKind::MacApp, "arm64") => "darwin-arm64",
            (PackageKind::MacApp, "amd64") => "darwin-amd64",
            (PackageKind::WindowsSetup, "amd64") => "windows-amd64",
            _ => unreachable!("unsupported update target"),
        }
    }
}

pub fn current() -> Option<Target> {
    target_for(std::env::consts::OS, std::env::consts::ARCH)
}

pub fn target_for(os: &str, arch: &str) -> Option<Target> {
    match os {
        "macos" => Some(Target {
            kind: PackageKind::MacApp,
            arch: release_arch(arch)?,
        }),
        "windows" if arch == "x86_64" => Some(Target {
            kind: PackageKind::WindowsSetup,
            arch: "amd64",
        }),
        _ => None,
    }
}

fn release_arch(arch: &str) -> Option<&'static str> {
    match arch {
        "aarch64" => Some("arm64"),
        "x86_64" => Some("amd64"),
        _ => None,
    }
}
