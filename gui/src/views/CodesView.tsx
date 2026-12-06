import { useMemo, useState } from "react";
import { open as pickOpen } from "@tauri-apps/plugin-dialog";
import { openPath } from "@tauri-apps/plugin-opener";
import { api, type RunResult, type DirEntry } from "../lib/api";
import { useI18n } from "../lib/i18n";

type Mode = "png" | "pdf" | "svg";

/** "Codes" tab: generate printable OID patterns from the project YAML. */
export function CodesView({ project, yamlPath }: { project: { root: string }; yamlPath: string }) {
  const { t } = useI18n();
  const [mode, setMode] = useState<Mode>("png");
  const [codeDim, setCodeDim] = useState("");
  const [dpi, setDpi] = useState("");
  const [pixelSize, setPixelSize] = useState("");
  const [outDir, setOutDir] = useState(project.root);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);
  const [files, setFiles] = useState<DirEntry[]>([]);

  const parsedFiles = useMemo(() => {
    if (!result || !result.stdout) return [];
    // tttool prints one "Writing oid-... (Code 123...)" line per file.
    const names: string[] = [];
    for (const line of result.stdout.split("\n")) {
      const m = line.match(/Writing\s+(\S+)/);
      if (m) names.push(m[1]);
    }
    return names;
  }, [result]);

  async function refreshFiles() {
    try {
      const entries = await api.fsReadDir(outDir);
      setFiles(
        entries.filter(
          (e) =>
            !e.is_dir &&
            (e.name.startsWith("oid-") || e.name.includes(".oid-codes.")),
        ),
      );
    } catch {
      setFiles([]);
    }
  }

  async function generate() {
    setBusy(true);
    setResult(null);
    try {
      const dim = codeDim.trim() || undefined;
      const res = dpi ? parseInt(dpi, 10) : undefined;
      const px = pixelSize ? parseInt(pixelSize, 10) : undefined;
      let r: RunResult;
      if (mode === "png") {
        r = await api.oidCodes(yamlPath, undefined, dim, res, px, outDir);
      } else {
        const ext = mode === "pdf" ? "pdf" : "svg";
        const format = mode === "pdf" ? "PDF" : "SVG";
        const base = yamlPath.slice(0, yamlPath.lastIndexOf("."));
        r = await api.oidTable(
          yamlPath,
          `${base}.oid-codes.${ext}`,
          format,
          dim,
          res,
          px,
          outDir,
        );
      }
      setResult(r);
      await refreshFiles();
    } catch (e) {
      setResult({ status: -1, stdout: "", stderr: String(e) });
    } finally {
      setBusy(false);
    }
  }

  async function pickDir() {
    try {
      const sel = await pickOpen({ directory: true, multiple: false, title: t("ws.codes.outDir") });
      if (typeof sel === "string") {
        setOutDir(sel);
        refreshFiles();
      }
    } catch (e) {
      setResult({ status: -1, stdout: "", stderr: String(e) });
    }
  }

  const ok = result !== null && result.status === 0;

  return (
    <div className="codes-view">
      <section className="codes-form">
        <h2>{t("ws.codesTitle")}</h2>
        <p className="hint">{t("ws.codesHint")}</p>

        <div className="codes-mode">
          {(["png", "pdf", "svg"] as Mode[]).map((m) => (
            <label key={m} className={`mode-opt ${mode === m ? "active" : ""}`}>
              <input type="radio" name="mode" checked={mode === m} onChange={() => setMode(m)} />
              <span>{t(`ws.codes.${m}`)}</span>
            </label>
          ))}
        </div>

        <div className="codes-grid">
          <div className="field">
            <label title={t("ws.codes.dimHint")}>{t("ws.codes.dim")}</label>
            <input
              className="input"
              value={codeDim}
              onChange={(e) => setCodeDim(e.target.value)}
              placeholder="30"
            />
          </div>
          <div className="field">
            <label title={t("ws.codes.dpiHint")}>{t("ws.codes.dpi")}</label>
            <input
              className="input"
              value={dpi}
              onChange={(e) => setDpi(e.target.value)}
              placeholder="1200"
            />
          </div>
          <div className="field">
            <label title={t("ws.codes.pixelHint")}>{t("ws.codes.pixel")}</label>
            <input
              className="input"
              value={pixelSize}
              onChange={(e) => setPixelSize(e.target.value)}
              placeholder="2"
            />
          </div>
          <div className="field wide">
            <div className="field-row">
              <button className="btn tiny" onClick={pickDir} title={t("ws.codes.outDirHint")}>
                {t("ws.codes.browse")}
              </button>
              <input
                className="input"
                value={outDir}
                onChange={(e) => setOutDir(e.target.value)}
                title={t("ws.codes.outDirHint")}
              />
            </div>
          </div>
        </div>

        <button
          className="btn primary"
          onClick={generate}
          disabled={busy || !outDir.trim()}
          title="tttool oid-codes / oid-table"
        >
          {busy ? t("ws.codes.generating") : t("ws.codes.generate")}
        </button>
      </section>

      <section className="codes-result">
        {result && (
          <div className={`result-banner ${ok ? "ok" : "ko"}`}>
            {ok ? t("ws.codes.ok") : t("ws.codes.ko", { n: result.status })}
          </div>
        )}
        {result?.stderr && <pre className="mono err">{result.stderr}</pre>}

        <h3>{t("ws.codes.resultFiles")}</h3>
        {parsedFiles.length > 0 && (
          <ul className="audio-list">
            {parsedFiles.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        )}
        {files.length > 0 ? (
          <>
            <ul className="audio-list">
              {files.map((f) => (
                <li key={f.name}>
                  {f.name} <span className="badge idle">{(f.size / 1024).toFixed(0)} kB</span>
                </li>
              ))}
            </ul>
            <button className="btn" onClick={() => openPath(outDir)} title={t("ws.codes.openFolder")}>
              {t("ws.codes.openFolder")}
            </button>
          </>
        ) : (
          parsedFiles.length === 0 && <p className="hint">{t("ws.codes.noFiles")}</p>
        )}
      </section>
    </div>
  );
}
