import { useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { api, type ProjectCreated } from "../lib/api";
import { useI18n } from "../lib/i18n";

/** "New project" screen: pick a folder, give it a name, choose the product-id. */
export function NewProject({
  recent,
  onOpenRecent,
  onCreated,
  onOpenExisting,
}: {
  recent: { yaml_path: string; audio_dir: string; root: string; name: string }[];
  onOpenRecent: (p: { yaml_path: string; audio_dir: string; root: string }) => void;
  onCreated: (p: ProjectCreated) => void;
  onOpenExisting: (p: ProjectCreated) => void;
}) {
  const { t, lang } = useI18n();
  const [folder, setFolder] = useState("");
  const [name, setName] = useState("");
  const [productId, setProductId] = useState(900);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [existingFiles, setExistingFiles] = useState(false);

  async function pickFolder() {
    try {
      const sel = await open({ directory: true, multiple: false, title: t("np.folder") });
      if (typeof sel === "string") {
        setFolder(sel);
        setError(null);
        const entries = await api.fsReadDir(sel);
        setExistingFiles(entries.length > 0);
      }
    } catch (e) {
      setError(String(e));
    }
  }

  async function create() {
    if (!folder || !name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const p = await api.projectCreate(folder, name.trim(), productId, "audio", lang);
      onCreated(p);
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }

  async function openExisting() {
    try {
      const sel = await open({
        multiple: false,
        filters: [{ name: "YAML", extensions: ["yaml", "yml"] }],
        title: t("np.openYaml"),
      });
      if (typeof sel === "string" && sel) {
        const root = sel.slice(0, sel.lastIndexOf("/")) || "/";
        onOpenExisting({ yaml_path: sel, audio_dir: `${root}/audio`, root });
      }
    } catch (e) {
      setError(String(e));
    }
  }

  return (
    <div className="new-project">
      <div className="np-step">
        <label className="np-label" title={t("np.folderHint")}>
          1. {t("np.folder")}
        </label>
        <div className="np-row">
          <button className="btn" onClick={pickFolder}>{t("np.choose")}</button>
          <input
            className="input path-input"
            value={folder}
            onChange={(e) => setFolder(e.target.value)}
            placeholder="/Users/…/my-books"
          />
        </div>
        {existingFiles && <p className="hint warn">{t("np.warnFolder")}</p>}
      </div>

      <div className="np-step">
        <label className="np-label" title={t("np.nameHint")}>
          2. {t("np.name")}
        </label>
        <input
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t("np.name")}
        />
      </div>

      <div className="np-step">
        <label className="np-label" title={t("np.productIdHint")}>
          3. {t("np.productId")}
        </label>
        <div className="np-row">
          <input
            className="input num-input"
            type="number"
            min={1}
            max={999}
            value={productId}
            onChange={(e) => setProductId(parseInt(e.target.value || "0", 10))}
          />
          <p className="hint">{t("np.productIdHint")}</p>
        </div>
      </div>

      {error && <p className="error">{error}</p>}

      <div className="np-actions">
        <button
          className="btn primary"
          onClick={create}
          disabled={busy || !folder || !name.trim() || productId < 1 || productId > 999}
        >
          {busy ? t("np.creating") : t("np.create")}
        </button>
        <button className="btn" onClick={openExisting} title={t("np.openYaml")}>
          {t("np.openYaml")}
        </button>
      </div>

      {recent.length > 0 && (
        <div className="np-recent">
          <p className="recent-title">{t("np.recent")}</p>
          {recent.map((r) => (
            <button
              key={r.yaml_path}
              className="recent-item"
              onClick={() => onOpenRecent(r)}
              title={r.yaml_path}
            >
              <span className="recent-name">{r.name}</span>
              <span className="recent-path">{r.root}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
