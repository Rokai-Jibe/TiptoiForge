# ⚒️ TiptoiForge

**Create and edit your TipToi books — no command line required.**
*(Crée et modifie tes livres TipToi, sans ligne de commande.)*

TiptoiForge is a cross-platform desktop app (macOS, Windows, Linux) built with
[Tauri 2](https://tauri.app) + React. It wraps the official
[tttool](https://github.com/entropia/tip-toi-reveng) engine (MIT) that reads
and writes the `.gme` files of the Ravensburger TipToi pen.

> This project lives in the `gui/` subfolder of the
> [Rokai-Jibe/TiptoiForge](https://github.com/Rokai-Jibe/TiptoiForge) fork of
> [tip-toi-reveng](https://github.com/entropia/tip-toi-reveng).

| ![New project](docs/screenshots/01-new-project.png) | ![Open a .gme](docs/screenshots/02-open-gme.png) |
| :---: | :---: |
| *New project wizard* | *Open & inspect an existing .gme* |

| ![YAML editor](docs/screenshots/05-editor.png) | ![Debug mode](docs/screenshots/03-debug.png) |
| :---: | :---: |
| *YAML editor with live validation & audio panel* | *Debug mode: generate a code-reading .gme* |

---

## Features

### Level 1 — create a book from scratch
- **Project wizard**: pick a folder, name your book, choose the product-id
  (900–950 recommended for your own productions)
- **YAML editor** (CodeMirror) with **live validation** in plain language:
  missing `product-id`, invalid actions, `welcome`/`media-path` problems…
- **Audio panel**: see which sounds are referenced by your YAML, which are
  unused, which are missing — add files with one click
- **Assemble**: build the `.gme` with clear error reporting
- **Printable OID codes**: one PNG per code, or a single printable sheet
  (PDF or SVG), with size / DPI / pixel-size options

### Level 2 — open & edit existing books
- **Open a `.gme`**: `info`, `lint`, **export to editable YAML** (with
  automatic `.bak` backup), **extract all audio** to `media/`
- **Change language** (EN/DE/FR or clear) and **change product-id** in place
- **Debug mode**: generate the special `.gme` that reads out every code
  (0–15000) so you can identify the zones of a book you don't own
- Text-to-speech detection: a warning is shown when your YAML uses `speak:`
  sections on a system without `espeak`/`pico2wave`

### Built-in help
Every option is explained in the interface (hover the labels), and a FAQ
explains how the pen works, how to choose a product-id, the audio format,
scripts, and the `.codes.yaml` memory file.

### Multi-language UI
English (default), German, French — your choice is remembered.

---

## Install (macOS)

> Windows & Linux builds will be available on the [Releases](https://github.com/Rokai-Jibe/TiptoiForge/releases)
> page once CI is set up.

```bash
hdiutil attach TiptoiForge_0.1.0_macos.dmg
# drag TiptoiForge.app into /Applications
```

The app bundles its own `tttool 1.11` binary — nothing else to install.

## Development

Prerequisites: [Rust](https://rustup.rs), Node.js ≥ 18.

```bash
npm install
npm run tauri dev      # run in dev mode (hot reload)
npm run tauri build    # production build (.app + .dmg on macOS)
```

> **Note (macOS DMG):** if `tauri build` fails at the DMG step with a Finder
> AppleScript timeout, build the image directly instead:
> ```bash
> hdiutil create -volname "TiptoiForge" \
>   -srcfolder src-tauri/target/release/bundle/macos/TiptoiForge.app \
>   -ov -format UDZO TiptoiForge.dmg
> ```

## Workflow in one screen

1. **New project** → `mon-livre.yaml` + `audio/` folder
2. Drop your sounds into `audio/` (OGG, mono, 22050 Hz —
   `ffmpeg -i in.wav -ar 22050 -ac 1 out.ogg`)
3. Edit the YAML: `product-id`, `welcome`, and one script per printed zone
4. **Assemble** → `mon-livre.gme`
5. **Codes** tab → printable PDF/PNG with the dot patterns
6. Copy the `.gme` onto the pen, print your book, tap away!

## License

[TiptoiForge](LICENSE) is MIT licensed.
The bundled [`tttool`](https://github.com/entropia/tip-toi-reveng) engine is
MIT, thanks to Joachim Breitner and the tip-toi-reveng community.
The debug digit audio comes from the public-domain recordings in the
tip-toi-reveng repo.
