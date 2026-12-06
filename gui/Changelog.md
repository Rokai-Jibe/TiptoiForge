# Changelog — TiptoiForge

## 0.1.0 (dev)

### Session 5 — packaging final
- Icône TiptoiForge (enclume + marteau) sur toutes les plateformes
- Build macOS production (.app + .dmg), README avec captures d'écran
- Liste des projets récents (persistée)

### Session 4 — Niveau 2 (ouvrir/modifier un .gme)
- Vue « Ouvrir un .gme » : info, lint, export en YAML éditable (backup .bak),
  extraction des audios, set-language (EN/DE/FR/vider), set-product-id
- Mode debug : génère le .gme qui annonce les codes OID (0–15000)
- Avertissement TTS si le YAML contient une section `speak:`

### Session 3 — codes OID imprimables
- Onglet « Codes » dans le workspace : PNG individuels ou feuille unique (PDF/SVG)
- Options : taille (mm), DPI, pixel-size, dossier de sortie
- Liste des fichiers générés + ouverture du dossier

### i18n
- English (default), German, French; choice persisted in localStorage
- Starter YAML written in the selected language

### Session 2 — workspace UI
- Sidebar: New project / Open .gme (N2) / Debug (N2) / Help
- Project creation (folder, name, product-id) + open existing YAML
- CodeMirror 6 YAML editor, live validation, audio panel, assemble

### Session 1 — fondations
- Squelette Tauri 2 + React (TypeScript), thème sombre
- Binaires `tttool` 1.11 (MIT) embarqués pour macOS / Windows / Linux
- Backend Rust : localisation du binaire, `tttool_info`, commandes de base
  (assemble, info, export, lint, set-language, set-product-id, oid-codes, oid-table)
- Écran d'accueil de vérification du moteur
