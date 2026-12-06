import { useState } from "react";
import { open as pickOpen } from "@tauri-apps/plugin-dialog";
import { openPath } from "@tauri-apps/plugin-opener";
import { api, type RunResult } from "../lib/api";
import { useI18n } from "../lib/i18n";

type Props = {
  onOpenProject: (p: { yaml_path: string; audio_dir: string; root: string }) => void;
};

/** "Open a .gme" screen (level 2): inspect, export to YAML, extract audio,
 *  change language / product-id. */
export function OpenGme({ onOpenProject }: Props) {
  const { t } = useI18n();
  const [gme, setGme] = useState("");
  const [pid, setPid] = useState("");
  const [lang, setLang] = useState("");
  const [busy, setBusy] = useState(false);
  const [output, setOutput] = useState<{ cmd: string; r: RunResult }[]>([]);

  async function pick() {
    try {
      const sel = await pickOpen({
        multiple: false,
        filters: [{ name: "GME", extensions: ["gme"] }],
        title: t("gme.title"),
      });
      if (typeof sel === "string" && sel) {
        setGme(sel);
        setPid("");
        setLang("");
        setOutput([]);
      }
    } catch (e) {
      setOutput([{ cmd: "pick", r: { status: -1, stdout: "", stderr: String(e) } }]);
    }
  }

  async function run(cmd: string, p: Promise<RunResult>) {
    setBusy(true);
    try {
      const r = await p;
      setOutput((o) => [...o, { cmd, r }]);
      // After info, try to read the product-id / language to prefill.
      if (cmd === "info") {
        const m = r.stdout.match(/Product ID:\s*(\d+)/);
        if (m) setPid(m[1]);
        const l = r.stdout.match(/Language:\s*(\S+)/);
        setLang(l && l[1] ? l[1] : "");
      }
    } catch (e) {
      setOutput((o) => [...o, { cmd, r: { status: -1, stdout: "", stderr: String(e) } }]);
    } finally {
      setBusy(false);
    }
  }

  async function exportYaml() {
    // tttool refuses to overwrite an existing YAML of the same name, so back
    // it up first if present.
    if (gme) {
      const base = gme.replace(/\.gme$/, "");
      const yamlPath = base + ".yaml";
      try {
        if (await api.fsExists(yamlPath)) {
          await api.fsCopy(yamlPath, yamlPath + ".bak");
        }
      } catch {
        /* ignore — export will fail loudly if needed */
      }
    }
    run("export", api.gmeExport(gme));
  }

  async function openExported() {
    if (!gme) return;
    const base = gme.replace(/\.gme$/, "");
    const yamlPath = base + ".yaml";
    const root = gme.slice(0, gme.lastIndexOf("/")) || "/";
    onOpenProject({ yaml_path: yamlPath, audio_dir: `${root}/media`, root });
  }

  async function setLanguage(empty: boolean) {
    run("set-lang", api.gmeSetLanguage(gme, empty ? undefined : lang || undefined, empty));
  }

  async function setProductId() {
    const n = parseInt(pid, 10);
    if (n < 0 || n > 9999 || Number.isNaN(n)) return;
    run("set-pid", api.gmeSetProductId(gme, n));
  }

  return (
    <div className="gme-view">
      <section className="gme-main">
        <h2>{t("gme.title")}</h2>
        <p className="hint">{t("gme.noFile")}</p>

        <div className="gme-pick-row">
          <button className="btn" onClick={pick}>
            {t("gme.pick")}
          </button>
          <input
            className="input path-input"
            value={gme}
            onChange={(e) => setGme(e.target.value)}
            placeholder="/Users/…/mon-livre.gme"
            readOnly
          />
        </div>
        {gme && (
          <div className="gme-actions">
            <button className="btn" disabled={busy || !gme} onClick={() => run("info", api.gmeInfo(gme))} title={t("gme.infoHint")}>
              ℹ️ {t("gme.info")}
            </button>
            <button className="btn" disabled={busy || !gme} onClick={() => run("lint", api.gmeLint(gme))} title={t("gme.lintHint")}>
              ✔ {t("gme.lint")}
            </button>
            <button className="btn" disabled={busy || !gme} onClick={exportYaml} title={t("gme.exportHint")}>
              ⇩ {t("gme.export")}
            </button>
            <button className="btn" disabled={busy || !gme} onClick={() => run("media", api.gmeMedia(gme))} title={t("gme.mediaHint")}>
              🎵 {t("gme.media")}
            </button>
          </div>
        )}

        {gme && (
          <div className="gme-inline-edit">
            <div className="gme-field">
              <label title={t("gme.setLangHint")}>{t("gme.setLang")}</label>
              <div className="gme-field-row">
                <select className="input" value={lang} onChange={(e) => setLang(e.target.value)}>
                  <option value="">—</option>
                  <option value="ENGLISH">{t("gme.langEn")}</option>
                  <option value="GERMAN">{t("gme.langDe")}</option>
                  <option value="FRENCH">{t("gme.langFr")}</option>
                </select>
                <button className="btn tiny" disabled={busy || !lang} onClick={() => setLanguage(false)}>
                  {t("gme.setLangApply")}
                </button>
                <button className="btn tiny" disabled={busy} onClick={() => setLanguage(true)}>
                  {t("gme.setLangEmpty")}
                </button>
              </div>
            </div>
            <div className="gme-field">
              <label title={t("gme.setPidHint")}>{t("gme.setPid")}</label>
              <div className="gme-field-row">
                <input
                  className="input num-input"
                  value={pid}
                  onChange={(e) => setPid(e.target.value)}
                  placeholder="900"
                />
                <button className="btn tiny" disabled={busy || !/^\d+$/.test(pid)} onClick={setProductId}>
                  {t("gme.setPidApply")}
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="gme-log">
        <h3>tttool</h3>
        {output.length === 0 ? (
          <p className="hint">—</p>
        ) : (
          output.map(({ cmd, r }, i) => (
            <div key={i} className="log-block">
              <div className={`result-banner ${r.status === 0 ? "ok" : "ko"}`}>
                {r.status === 0 ? t("gme.resultOk") : t("gme.resultKo", { n: r.status })}
                <span className="log-cmd">{cmd}</span>
              </div>
              {r.stdout && <pre className="mono">{r.stdout}</pre>}
              {r.stderr && <pre className="mono err">{r.stderr}</pre>}
              {cmd === "export" && r.status === 0 && (
                <button className="btn" onClick={openExported} title={t("gme.openProjectHint")}>
                  {t("gme.openProject")}
                </button>
              )}
              {cmd === "media" && r.status === 0 && (
                <button className="btn" onClick={() => openPath((gme.slice(0, gme.lastIndexOf("/")) || "/") + "/media")}>
                  {t("ws.codes.openFolder")}
                </button>
              )}
            </div>
          ))
        )}
      </section>
    </div>
  );
}
