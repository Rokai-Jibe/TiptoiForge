//! TiptoiForge — main backend.
//!
//! Thin, safe wrapper around the `tttool` CLI. Commands are organized to
//! mirror the planned feature areas:
//!   - `tttool_info`            : locate the bundled binary
//!   - `run_tttool`             : generic runner (used by later feature work)
//!   - `gme_assemble`           : build a .gme from a .yaml   (Niveau 1)
//!   - `gme_info/export/lint`   : analyze an existing .gme     (Niveau 2)
//!   - `gme_set_language` / `gme_set_product_id` (Niveau 2)
//!   - `oid_codes` / `oid_table`: generate the print codes     (Niveau 1)

mod fs;
mod tttool;

/// Locate the bundled tttool binary and report its version.
#[tauri::command]
fn tttool_info(app: tauri::AppHandle) -> Result<tttool::TttoolInfo, String> {
    Ok(tttool::info(&app))
}

#[tauri::command]
fn run_tttool(
    app: tauri::AppHandle,
    args: Vec<String>,
    cwd: Option<String>,
) -> Result<tttool::RunResult, String> {
    let cwd = cwd.map(std::path::PathBuf::from);
    tttool::run(&app, &args, cwd.as_deref())
}

/// `tttool assemble input.yaml [output.gme]` — build a GME file from YAML.
/// All paths must be absolute.
#[tauri::command]
fn gme_assemble(
    app: tauri::AppHandle,
    yaml_path: String,
    output_path: Option<String>,
    no_date: bool,
) -> Result<tttool::RunResult, String> {
    let mut args = vec!["assemble".to_string()];
    if no_date {
        args.push("--no-date".to_string());
    }
    args.push(yaml_path);
    if let Some(out) = output_path {
        args.push(out);
    }
    tttool::run(&app, &args, None)
}

/// `tttool info file.gme`
#[tauri::command]
fn gme_info(app: tauri::AppHandle, gme_path: String) -> Result<tttool::RunResult, String> {
    tttool::run(&app, &["info".into(), gme_path], None)
}

/// `tttool export file.gme` — dump the GME as human-readable YAML.
#[tauri::command]
fn gme_export(app: tauri::AppHandle, gme_path: String) -> Result<tttool::RunResult, String> {
    tttool::run(&app, &["export".into(), gme_path], None)
}

/// `tttool lint file.gme`
#[tauri::command]
fn gme_lint(app: tauri::AppHandle, gme_path: String) -> Result<tttool::RunResult, String> {
    tttool::run(&app, &["lint".into(), gme_path], None)
}

/// `tttool set-language (--empty | LANG) GME` — modifies the GME in place.
#[tauri::command]
fn gme_set_language(
    app: tauri::AppHandle,
    gme_path: String,
    language: Option<String>,
    empty: bool,
) -> Result<tttool::RunResult, String> {
    let mut args = vec!["set-language".to_string()];
    if empty {
        args.push("--empty".into());
    } else if let Some(l) = language {
        args.push(l);
    } else {
        return Err("no language given and --empty not set".into());
    }
    args.push(gme_path);
    tttool::run(&app, &args, None)
}

/// `tttool set-product-id PRODUCT-ID GME` — modifies the GME in place.
/// NOTE: argument order is PRODUCT-ID first, then the GME file.
#[tauri::command]
fn gme_set_product_id(
    app: tauri::AppHandle,
    gme_path: String,
    new_id: u32,
) -> Result<tttool::RunResult, String> {
    let args = vec!["set-product-id".into(), new_id.to_string(), gme_path];
    tttool::run(&app, &args, None)
}

/// `tttool media GME` — dumps all audio samples into `media/<gme>_%s` next to
/// the GME file.
#[tauri::command]
fn gme_media(app: tauri::AppHandle, gme_path: String) -> Result<tttool::RunResult, String> {
    tttool::run(&app, &["media".into(), gme_path], None)
}

/// Generate a debug GME for the given product ID: a book that reads every OID
/// (0–15000) as spoken digits, so you can identify the zones of an existing
/// printed book.
///
/// Writes to `<out_dir>/debug-<pid>.gme` (plus `debug-<pid>.codes.yaml`).
#[tauri::command]
fn debug_create(
    app: tauri::AppHandle,
    product_id: u32,
    out_dir: String,
) -> Result<tttool::RunResult, String> {
    use tauri::Manager;
    let out = std::path::Path::new(&out_dir);
    std::fs::create_dir_all(out)
        .map_err(|e| format!("cannot create {out_dir}: {e}"))?;

    // Locate the bundled debug template + digit audio (resources dir).
    let resource_dir = app
        .path()
        .resource_dir()
        .map_err(|e| format!("cannot resolve resource dir: {e}"))?;
    let template = resource_dir.join("binaries/debug/debug.yaml");
    let digits = resource_dir.join("binaries/debug/audio/digits");
    if !template.is_file() {
        return Err(format!("debug template not found: {template:?}"));
    }
    if !digits.is_dir() {
        return Err(format!("debug digit audio not found: {digits:?}"));
    }

    let yaml_name = format!("debug-{product_id}.yaml");
    let yaml_path = out.join(&yaml_name);

    // Rewrite the template: set the target product-id and point media-path at
    // the absolute digit folder.
    let content = std::fs::read_to_string(&template)
        .map_err(|e| format!("cannot read {template:?}: {e}"))?;
    let mut lines = Vec::new();
    for line in content.lines() {
        let trimmed = line.trim_start();
        if trimmed.starts_with("product-id:") {
            lines.push(format!("product-id: {product_id}"));
        } else if trimmed.starts_with("media-path:") {
            lines.push(format!("media-path: {}", digits.to_string_lossy().replace('\\', "/")));
        } else {
            lines.push(line.to_string());
        }
    }
    std::fs::write(&yaml_path, lines.join("\n"))
        .map_err(|e| format!("cannot write {yaml_path:?}: {e}"))?;

    // Assemble. tttool writes the .gme next to the YAML; audio paths in the
    // template are absolute, so cwd does not matter for the digits.
    tttool::run(&app, &["assemble".into(), yaml_path.to_string_lossy().into_owned()], None)
}

/// `tttool oid-codes input.yaml` — writes PNG/SVG files named `oid-<id>-...`
/// to `cwd` (the working directory of the process).
/// NOTE: tttool expects global options BEFORE the subcommand.
#[tauri::command]
fn oid_codes(
    app: tauri::AppHandle,
    yaml_path: String,
    image_format: Option<String>,
    code_dim: Option<String>,
    dpi: Option<u32>,
    pixel_size: Option<u32>,
    cwd: Option<String>,
) -> Result<tttool::RunResult, String> {
    let mut args: Vec<String> = Vec::new();
    if let Some(f) = image_format {
        args.push("--image-format".into());
        args.push(f);
    }
    if let Some(d) = code_dim {
        args.push("--code-dim".into());
        args.push(d);
    }
    if let Some(v) = dpi {
        args.push("--dpi".into());
        args.push(v.to_string());
    }
    if let Some(v) = pixel_size {
        args.push("--pixel-size".into());
        args.push(v.to_string());
    }
    args.push("oid-codes".into());
    args.push(yaml_path);
    let cwd = cwd.map(std::path::PathBuf::from);
    tttool::run(&app, &args, cwd.as_deref())
}

/// `tttool oid-table input.yaml [output.pdf|svg]` — one printable sheet.
/// NOTE: tttool expects global options BEFORE the subcommand.
#[tauri::command]
fn oid_table(
    app: tauri::AppHandle,
    yaml_path: String,
    output_path: Option<String>,
    image_format: Option<String>,
    code_dim: Option<String>,
    dpi: Option<u32>,
    pixel_size: Option<u32>,
    cwd: Option<String>,
) -> Result<tttool::RunResult, String> {
    let mut args: Vec<String> = Vec::new();
    if let Some(f) = image_format {
        args.push("--image-format".into());
        args.push(f);
    }
    if let Some(d) = code_dim {
        args.push("--code-dim".into());
        args.push(d);
    }
    if let Some(v) = dpi {
        args.push("--dpi".into());
        args.push(v.to_string());
    }
    if let Some(v) = pixel_size {
        args.push("--pixel-size".into());
        args.push(v.to_string());
    }
    args.push("oid-table".into());
    args.push(yaml_path);
    if let Some(out) = output_path {
        args.push(out);
    }
    let cwd = cwd.map(std::path::PathBuf::from);
    tttool::run(&app, &args, cwd.as_deref())
}

/// Create a new project folder (starter YAML + audio directory).
#[tauri::command]
fn project_create(
    root: String,
    name: String,
    product_id: u32,
    audio_dir_name: String,
    lang: String,
) -> Result<fs::ProjectCreated, String> {
    fs::create_project(&root, &name, product_id, &audio_dir_name, &lang)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            tttool_info,
            run_tttool,
            gme_assemble,
            gme_info,
            gme_export,
            gme_lint,
            gme_set_language,
            gme_set_product_id,
            gme_media,
            debug_create,
            oid_codes,
            oid_table,
            project_create,
            fs::fs_read_text,
            fs::fs_write_text,
            fs::fs_exists,
            fs::fs_create_dir_all,
            fs::fs_read_dir,
            fs::fs_copy
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
