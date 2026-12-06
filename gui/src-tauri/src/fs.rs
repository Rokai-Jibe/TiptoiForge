//! File-system helpers exposed to the frontend.
//!
//! TiptoiForge is a local desktop tool working on user-created project
//! folders; like any IDE it needs read/write access to the file system.
//! All paths are absolute or relative to the user's own selections made
//! through the native dialogs.

use serde::Serialize;
use std::path::Path;

#[derive(Serialize)]
pub struct DirEntry {
    pub name: String,
    pub is_dir: bool,
    pub size: u64,
}

#[derive(Serialize)]
pub struct ProjectCreated {
    pub yaml_path: String,
    pub audio_dir: String,
    pub root: String,
}

#[tauri::command]
pub fn fs_read_text(path: String) -> Result<String, String> {
    std::fs::read_to_string(&path).map_err(|e| format!("{path}: {e}"))
}

#[tauri::command]
pub fn fs_write_text(path: String, content: String) -> Result<(), String> {
    std::fs::write(&path, content).map_err(|e| format!("{path}: {e}"))
}

#[tauri::command]
pub fn fs_exists(path: String) -> bool {
    Path::new(&path).exists()
}

#[tauri::command]
pub fn fs_create_dir_all(path: String) -> Result<(), String> {
    std::fs::create_dir_all(&path).map_err(|e| format!("{path}: {e}"))
}

#[tauri::command]
pub fn fs_copy(src: String, dst: String) -> Result<(), String> {
    std::fs::copy(&src, &dst).map_err(|e| format!("{src} → {dst}: {e}")).map(|_| ())
}

#[tauri::command]
pub fn fs_read_dir(path: String) -> Result<Vec<DirEntry>, String> {
    let mut entries: Vec<DirEntry> = std::fs::read_dir(&path)
        .map_err(|e| format!("{path}: {e}"))?
        .filter_map(|r| {
            let r = r.ok()?;
            let ft = r.file_type().ok()?;
            let size = r.metadata().map(|m| m.len()).unwrap_or(0);
            Some(DirEntry {
                name: r.file_name().to_string_lossy().into_owned(),
                is_dir: ft.is_dir(),
                size,
            })
        })
        .collect();
    entries.sort_by(|a, b| b.is_dir.cmp(&a.is_dir).then(a.name.cmp(&b.name)));
    Ok(entries)
}

/// Create a new project folder containing a starter YAML and an `audio/` dir.
///
/// `root` is the target folder (we `create_dir_all` it). The project YAML is
/// placed at `<root>/<slug>.yaml`. `lang` ("en"|"de"|"fr") selects the
/// language of the starter YAML comments.
pub fn create_project(
    root: &str,
    name: &str,
    product_id: u32,
    audio_dir_name: &str,
    lang: &str,
) -> Result<ProjectCreated, String> {
    let root_path = Path::new(root);
    let slug = slugify(name);
    let yaml_rel = format!("{slug}.yaml");
    let yaml_path = root_path.join(&yaml_rel);
    let audio_dir = root_path.join(audio_dir_name);

    std::fs::create_dir_all(&audio_dir)
        .map_err(|e| format!("cannot create audio folder {audio_dir:?}: {e}"))?;

    let yaml = starter_yaml(name, product_id, audio_dir_name, lang);
    std::fs::write(&yaml_path, yaml).map_err(|e| format!("cannot write {yaml_path:?}: {e}"))?;

    Ok(ProjectCreated {
        yaml_path: yaml_path.to_string_lossy().into_owned(),
        audio_dir: audio_dir.to_string_lossy().into_owned(),
        root: root_path.to_string_lossy().into_owned(),
    })
}

/// ASCII-ish slug: lowercase, keep letters/digits, replace the rest with `-`.
/// Falls back to `projet` when nothing is left.
pub fn slugify(s: &str) -> String {
    let out: String = s
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() {
                c.to_ascii_lowercase()
            } else {
                '-'
            }
        })
        .collect();
    let trimmed = out.trim_matches('-');
    if trimmed.is_empty() {
        "projet".to_string()
    } else {
        trimmed.to_string()
    }
}

/// Starter YAML content, localized (comments + example audio names).
fn starter_yaml(name: &str, product_id: u32, audio_dir_name: &str, lang: &str) -> String {
    let slug = slugify(name);
    match lang {
        "de" => format!(
            r#"# ============================================================
# TiptoiForge — Projekt „{name}“
# ============================================================
# Diese Datei beschreibt dein TipToi-Buch: seine Logik (Skripte) und
# Töne (Audio). Baue sie mit dem Button „GME bauen“.

# Produkt-ID (empfohlen: zwischen 900 und 950).
# Der Stift ordnet genau eine GME-Datei pro Produkt-ID zu.
product-id: {pid}

# Freier Kommentar, gespeichert in der GME-Datei (wird ignoriert).
comment: "{comment}"

# Ton, der beim Aktivieren des Produkts abgespielt wird.
# Die zugehörige Datei (z. B. audio/hallo.ogg) muss existieren.
welcome: hallo

# Ort der Audiodateien. „%s“ wird durch den Tonnamen ersetzt
# (hallo -> audio/hallo.ogg; Endungen .ogg/.wav/.mp3/.flac).
media-path: {audio}/%s

# Buchlogik: Was macht der Stift, wenn man auf eine gedruckte Zone tippt?
# Die Namen (eins, zwei…) dienen als Bezeichnung; TiptoiForge weist ihnen
# OID-Codes zu und merkt sie in {slug}.codes.yaml.
scripts:
  eins:
    - P(hallo)
  zwei:
    - P(hallo)
"#,
            name = name,
            pid = product_id,
            comment = escape_yaml_str(name),
            audio = audio_dir_name,
            slug = slug,
        ),
        "fr" => format!(
            r#"# ============================================================
# TiptoiForge — projet « {name} »
# ============================================================
# Ce fichier décrit votre livre TipToi : sa logique (scripts) et
# ses sons (audio). Compilez-le avec le bouton « Assembler ».

# Identifiant du produit (recommandé : entre 900 et 950).
# Le stylo associe un seul GME à une product-id.
product-id: {pid}

# Commentaire libre, stocké dans le GME (ignoré par le stylo).
comment: "{comment}"

# Son joué quand on active le produit (en tapant son code d'activation).
# Le fichier correspondant (audio/bonjour.ogg par ex.) doit exister.
welcome: bonjour

# Emplacement des fichiers audio. « %s » sera remplacé par le nom
# du son (bonjour -> audio/bonjour.ogg ; extensions .ogg/.wav/.mp3/.flac).
media-path: {audio}/%s

# Logique du livre : pour chaque zone imprimée (un OID), que fait le stylo.
# Les noms (un, deux…) servent de repère ; TiptoiForge leur attribue
# des codes OID et les mémorise dans {slug}.codes.yaml.
scripts:
  un:
    - P(bonjour)
  deux:
    - P(bonjour)
"#,
            name = name,
            pid = product_id,
            comment = escape_yaml_str(name),
            audio = audio_dir_name,
            slug = slug,
        ),
        _ => format!(
            r#"# ============================================================
# TiptoiForge — project "{name}"
# ============================================================
# This file describes your TipToi book: its logic (scripts) and
# its sounds (audio). Build it with the "Assemble" button.

# Product ID (recommended: between 900 and 950).
# The pen maps exactly one GME file per product ID.
product-id: {pid}

# Free comment, stored in the GME file (ignored by the pen).
comment: "{comment}"

# Sound played when the product is activated (tap its activation code).
# The corresponding file (e.g. audio/hello.ogg) must exist.
welcome: hello

# Where audio files live. "%s" is replaced by the sound name
# (hello -> audio/hello.ogg; extensions .ogg/.wav/.mp3/.flac).
media-path: {audio}/%s

# Book logic: what the pen does for each printed zone (an OID).
# The names (one, two…) are labels; TiptoiForge assigns them OID
# codes and remembers them in {slug}.codes.yaml.
scripts:
  one:
    - P(hello)
  two:
    - P(hello)
"#,
            name = name,
            pid = product_id,
            comment = escape_yaml_str(name),
            audio = audio_dir_name,
            slug = slug,
        ),
    }
}

/// Escape a user string for safe embedding in a double-quoted YAML scalar.
fn escape_yaml_str(s: &str) -> String {
    s.replace('\\', "\\\\").replace('"', "\\\"")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn slugify_basics() {
        assert_eq!(slugify("Mon Livre"), "mon-livre");
        assert_eq!(slugify("abc"), "abc");
        assert_eq!(slugify("!!!"), "projet");
        assert_eq!(slugify("  Espaces  "), "espaces");
    }

    #[test]
    fn create_project_in_temp() {
        let dir = std::env::temp_dir().join(format!("ttforge-test-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let root = dir.join("root");
        let p = create_project(root.to_str().unwrap(), "Mon Livre", 900, "audio", "fr").unwrap();
        assert!(std::path::Path::new(&p.yaml_path).is_file());
        assert!(std::path::Path::new(&p.audio_dir).is_dir());
        let content = std::fs::read_to_string(&p.yaml_path).unwrap();
        assert!(content.contains("product-id: 900"));
        let _ = std::fs::remove_dir_all(&dir);
    }
}
