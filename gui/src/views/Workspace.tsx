import { useEffect, useMemo, useState } from "react";
import { open as dialogOpen } from "@tauri-apps/plugin-dialog";
import { YamlEditor } from "../components/YamlEditor";
import { CodesView } from "./CodesView";
import { api, type RunResult, type DirEntry } from "../lib/api";
import { useI18n } from "../lib/i18n";
import { validateTiptoiYaml, expectedAudioNames, AUDIO_EXTS, type Diagnostic } from "../lib/yaml-validate";

type Props = {
  project: { yaml_path: string; audio_dir: string; root: string };
};

export function Workspace({ project }: Props) {
  const { t } = useI18n();
  const [yaml, setYaml] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [audioFiles, setAudioFiles] = useState<DirEntry[]>([]);
  const [assembleOut, setAssembleOut] = useState<RunResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"edit" | "codes" | "result">("edit");
  const [diagErr, setDiagErr] = useState<string | null>(null);

  const diags = useMemo<Diagnostic[]>(() => (loaded ? validateTiptoiYaml(yaml, t) : []), [yaml, loaded, t]);
  const refs = useMemo(() => (loaded ? expectedAudioNames(yaml) : new Set<string>()), [yaml, loaded]);

  async function refreshAudios() {
    try {
      const entries = await api.fsReadDir(project.audio_dir);
      setAudioFiles(entries.filter((e) => !e.is_dir && AUDIO_EXTS.some((ext) => e.name.endsWith(ext))));
    } catch {
      setAudioFiles([]);
    }
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const content = await api.fsReadText(project.yaml_path);
        if (cancelled) return;
        setYaml(content);
        setLoaded(true);
        setAssembleOut(null);
        await refreshAudios();
      } catch (e) {
        if (!cancelled) setDiagErr(String(e));
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.yaml_path]);

  async function save() {
    await api.fsWriteText(project.yaml_path, yaml);
  }

  async function assemble() {
    setBusy(true);
    setTab("result");
    try {
      await api.fsWriteText(project.yaml_path, yaml);
      const r = await api.assemble(project.yaml_path);
      setAssembleOut(r);
    } catch (e) {
      setAssembleOut({ status: -1, stdout: "", stderr: String(e) });
    } finally {
      setBusy(false);
    }
  }

  // Re-parse the latest YAML for the Codes view (it reads the file itself).
  async function saveForCodes() {
    await api.fsWriteText(project.yaml_path, yaml);
  }

  async function pickAudio() {
    try {
      const sel = await dialogOpen({
        multiple: true,
        filters: [{ name: "Audio", extensions: ["ogg", "wav", "mp3", "flac"] }],
        title: t("ws.audioAddHint"),
      });
      if (Array.isArray(sel)) {
        for (const src of sel) {
          const name = src.split("/").pop() ?? src;
          await api.fsCopy(src, `${project.audio_dir}/${name}`);
        }
        await refreshAudios();
      }
    } catch (e) {
      setDiagErr(String(e));
    }
  }

  const missingAudios = [...refs].filter(
    (n) => !audioFiles.some((f) => AUDIO_EXTS.some((ext) => f.name === n + ext)),
  );
  const hasTts = loaded && /(^|\n)\s*speak\s*:/.test(yaml);

  return (
    <div className="workspace">
      <div className="ws-toolbar">
        <div className="ws-tabs">
          <button className={tab === "edit" ? "tab active" : "tab"} onClick={() => setTab("edit")}>
            {t("ws.tabEdit")}
          </button>
          <button
            className={tab === "codes" ? "tab active" : "tab"}
            onClick={() => {
              saveForCodes().catch(() => {});
              setTab("codes");
            }}
          >
            {t("ws.codesTab")}
          </button>
          <button className={tab === "result" ? "tab active" : "tab"} onClick={() => setTab("result")}>
            {t("ws.tabResult")}
          </button>
        </div>
        {tab === "edit" && (
          <>
            <button className="btn" onClick={save} title={t("ws.saveHint")}>
              💾 {t("ws.save")}
            </button>
            <button
              className="btn primary"
              onClick={assemble}
              disabled={busy || !loaded}
              title={t("ws.assembleHint")}
            >
              {busy ? t("ws.assembling") : `⚙ ${t("ws.assemble")}`}
            </button>
          </>
        )}
      </div>

      <div className="ws-body">
        {tab === "edit" ? (
          <>
            <div className="editor-wrap">
              {loaded ? (
                <YamlEditor value={yaml} onChange={setYaml} diagnostics={diags} />
              ) : (
                <p className="muted">{t("ws.loading")}</p>
              )}
            </div>
            <aside className="side-panel">
              {diags.length > 0 && (
                <section>
                  <h3>{t("ws.checks")}</h3>
                  <ul className="diags">
                    {diags.map((d, i) => (
                      <li key={i} className={d.severity}>
                        {d.message}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              <section>
                <div className="side-head">
                  <h3>{t("ws.audio")}</h3>
                  <button className="btn tiny" onClick={pickAudio} title={t("ws.audioAddHint")}>
                    {t("ws.audioAdd")}
                  </button>
                </div>
                {audioFiles.length === 0 ? (
                  <p className="hint">{t("ws.audioEmpty")}</p>
                ) : (
                  <ul className="audio-list">
                    {audioFiles.map((f) => (
                      <li key={f.name} data-ref={refs.has(stripExt(f.name))}>
                        {f.name}
                        {refs.has(stripExt(f.name)) ? (
                          <span className="badge">{t("ws.audioUsed")}</span>
                        ) : (
                          <span className="badge idle">{t("ws.audioUnused")}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {missingAudios.length > 0 && (
                  <p className="hint warn">
                    {t("ws.audioMissing")}
                    {missingAudios.join(", ")}
                  </p>
                )}
              </section>
              {hasTts && (
                <section>
                  <h3>TTS</h3>
                  <p className="hint">{t("ws.ttsWarn")}</p>
                </section>
              )}
            </aside>
          </>
        ) : tab === "codes" ? (
          <CodesView project={project} yamlPath={project.yaml_path} />
        ) : (
          <div className="result-pane">
            {diagErr && <p className="error">{diagErr}</p>}
            {assembleOut === null ? (
              <p className="muted">{t("ws.resultPick")}</p>
            ) : (
              <>
                <div className={`result-banner ${assembleOut.status === 0 ? "ok" : "ko"}`}>
                  {assembleOut.status === 0
                    ? t("ws.resultOk")
                    : t("ws.resultKo", { n: assembleOut.status })}
                </div>
                {assembleOut.stdout && <pre className="mono">{assembleOut.stdout}</pre>}
                {assembleOut.stderr && <pre className="mono err">{assembleOut.stderr}</pre>}
                {assembleOut.status === 0 && <p className="hint">{t("ws.resultNext")}</p>}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function stripExt(name: string) {
  for (const ext of AUDIO_EXTS) {
    if (name.endsWith(ext)) return name.slice(0, -ext.length);
  }
  return name;
}
