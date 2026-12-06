import { useState } from "react";
import { open as pickOpen } from "@tauri-apps/plugin-dialog";
import { openPath } from "@tauri-apps/plugin-opener";
import { api, type RunResult } from "../lib/api";
import { useI18n } from "../lib/i18n";

/** Debug mode: generate a .gme that reads out every tapped OID (0–15000),
 *  to identify the zones of an existing printed book. */
export function DebugView() {
  const { t } = useI18n();
  const [pid, setPid] = useState("945");
  const [outDir, setOutDir] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);

  async function pickDir() {
    try {
      const sel = await pickOpen({ directory: true, multiple: false, title: t("gme.dbgOut") });
      if (typeof sel === "string") setOutDir(sel);
    } catch (e) {
      setResult({ status: -1, stdout: "", stderr: String(e) });
    }
  }

  async function generate() {
    const n = parseInt(pid, 10);
    if (!outDir || Number.isNaN(n) || n < 1 || n > 999) return;
    setBusy(true);
    setResult(null);
    try {
      const r = await api.debugCreate(n, outDir);
      setResult(r);
    } catch (e) {
      setResult({ status: -1, stdout: "", stderr: String(e) });
    } finally {
      setBusy(false);
    }
  }

  const ok = result !== null && result.status === 0;
  const outFile = outDir ? `${outDir}/debug-${pid}.gme` : "";

  return (
    <div className="gme-view single">
      <section className="gme-main">
        <h2>{t("dbg.title")}</h2>
        <p className="hint">{t("gme.dbgText")}</p>

        <div className="gme-field">
          <label title={t("gme.dbgPidHint")}>{t("gme.dbgPid")}</label>
          <input
            className="input num-input"
            value={pid}
            onChange={(e) => setPid(e.target.value)}
            min={1}
            max={999}
          />
        </div>

        <div className="gme-field">
          <label title={t("gme.dbgOutHint")}>{t("gme.dbgOut")}</label>
          <div className="gme-field-row">
            <button className="btn tiny" onClick={pickDir}>
              {t("ws.codes.browse")}
            </button>
            <input
              className="input path-input"
              value={outDir}
              onChange={(e) => setOutDir(e.target.value)}
              placeholder="/Users/…/debug"
              readOnly
            />
          </div>
        </div>

        <button
          className="btn primary"
          onClick={generate}
          disabled={busy || !outDir || !/^\d+$/.test(pid)}
        >
          {busy ? t("gme.dbgGenerating") : t("gme.dbgGenerate")}
        </button>

        {result && (
          <div className="log-block" style={{ marginTop: 14 }}>
            <div className={`result-banner ${ok ? "ok" : "ko"}`}>
              {ok ? t("gme.resultOk") : t("gme.resultKo", { n: result.status })}
            </div>
            {result.stdout && <pre className="mono">{result.stdout}</pre>}
            {result.stderr && <pre className="mono err">{result.stderr}</pre>}
            {ok && (
              <>
                <button className="btn" onClick={() => openPath(outFile)} style={{ marginTop: 8 }}>
                  {t("ws.codes.openFolder")}
                </button>
                <p className="hint" style={{ marginTop: 10 }}>
                  {t("gme.dbgNext")}
                </p>
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
