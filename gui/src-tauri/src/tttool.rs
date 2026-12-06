//! Wrapper around the external `tttool` binary (from the tip-toi-reveng project,
//! MIT licensed). The binary is shipped per-platform in `binaries/<platform>/`.

use serde::Serialize;
use std::path::{Path, PathBuf};
use std::process::Command;
use tauri::{AppHandle, Manager};

#[derive(Serialize)]
pub struct TttoolInfo {
    pub path: String,
    pub version: String,
    pub ok: bool,
}

#[derive(Serialize)]
pub struct RunResult {
    pub status: i32,
    pub stdout: String,
    pub stderr: String,
}

/// Subdirectory name for the current platform inside `binaries/`.
fn platform_dir() -> &'static str {
    #[cfg(target_os = "macos")]
    {
        "macos"
    }
    #[cfg(target_os = "windows")]
    {
        "windows"
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        "linux"
    }
}

fn binary_name() -> &'static str {
    if platform_dir() == "windows" {
        "tttool.exe"
    } else {
        "tttool"
    }
}

/// Locate the binary, given the Tauri resource dir (None in tests/dev when
/// unavailable). Candidates, in order:
/// 1. `TIPTOIFORGE_TTTOOL` environment variable (explicit override)
/// 2. `<resource_dir>/binaries/<platform>/tttool`
/// 3. dev fallback: the source tree (`<src-tauri>/binaries/<platform>/tttool`)
pub fn locate(resource_dir: Option<&Path>) -> Option<PathBuf> {
    let name = binary_name();

    if let Ok(p) = std::env::var("TIPTOIFORGE_TTTOOL") {
        let path = PathBuf::from(p);
        if path.is_file() {
            return Some(path);
        }
    }

    if let Some(dir) = resource_dir {
        let path = dir.join("binaries").join(platform_dir()).join(name);
        if path.is_file() {
            return Some(path);
        }
    }

    let dev_path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("binaries")
        .join(platform_dir())
        .join(name);
    if dev_path.is_file() {
        return Some(dev_path);
    }

    None
}

fn not_found() -> String {
    format!(
        "tttool ({}) not found. Checked: $TIPTOIFORGE_TTTOOL, the bundled resources, and the source tree at src-tauri/binaries/{}/{}.",
        binary_name(),
        platform_dir(),
        binary_name()
    )
}

/// Run `tttool` with the given arguments. All paths passed as arguments must be
/// absolute.
pub fn run(app: &AppHandle, args: &[String], cwd: Option<&Path>) -> Result<RunResult, String> {
    let resource_dir = app.path().resource_dir().ok();
    let bin = locate(resource_dir.as_deref()).ok_or_else(not_found)?;

    let mut cmd = Command::new(&bin);
    cmd.args(args);
    if let Some(dir) = cwd {
        cmd.current_dir(dir);
    }

    let output = cmd
        .output()
        .map_err(|e| format!("failed to run tttool ({bin:?}): {e}"))?;

    Ok(RunResult {
        status: output.status.code().unwrap_or(-1),
        stdout: String::from_utf8_lossy(&output.stdout).into_owned(),
        stderr: String::from_utf8_lossy(&output.stderr).into_owned(),
    })
}

/// Report the located binary and its version. `--version` is not a tttool
/// option, so we parse the banner of `--help` ("tttool-1.11").
pub fn info(app: &AppHandle) -> TttoolInfo {
    let resource_dir = app.path().resource_dir().ok();
    let Some(bin) = locate(resource_dir.as_deref()) else {
        return TttoolInfo {
            path: not_found(),
            version: "not found".into(),
            ok: false,
        };
    };

    let version = match run(app, &["--help".to_string()], None) {
        Ok(r) => {
            r.stdout
                .lines()
                .find_map(|l| l.trim_start().strip_prefix("tttool-"))
                .unwrap_or("unknown")
                .to_string()
        }
        Err(_) => "unknown".into(),
    };

    TttoolInfo {
        path: bin.to_string_lossy().into_owned(),
        version,
        ok: true,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_bundled_or_dev_binary() {
        let path = locate(None).expect("tttool binary should be locatable in dev");
        assert!(path.is_file());
        assert!(path
            .file_name()
            .map(|n| n.to_os_string() == binary_name())
            .unwrap_or(false));
    }
}
