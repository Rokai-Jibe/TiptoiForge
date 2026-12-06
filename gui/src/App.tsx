import { useEffect, useMemo, useState } from "react";
import { NewProject } from "./views/NewProject";
import { Workspace } from "./views/Workspace";
import { OpenGme } from "./views/OpenGme";
import { DebugView } from "./views/DebugView";
import { api, type ProjectCreated, type TttoolInfo } from "./lib/api";
import { I18nContext, LANGS, loadLang, saveLang, translate, useI18n, type I18n, type Lang } from "./lib/i18n";
import "./App.css";

type View = "new" | "workspace" | "open" | "debug" | "help";
const RECENT_KEY = "tiptoi-forge.recent";
const MAX_RECENT = 6;

type Recent = { yaml_path: string; audio_dir: string; root: string; name: string };

function loadRecent(): Recent[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((r) => r && typeof r.yaml_path === "string").slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
}

export function App() {
  const [view, setView] = useState<View>("new");
  const [project, setProject] = useState<ProjectCreated | null>(null);
  const [engine, setEngine] = useState<TttoolInfo | null>(null);
  const [lang, setLangState] = useState<Lang>(loadLang);
  const [recent, setRecent] = useState<Recent[]>(loadRecent);

  useEffect(() => {
    api.tttoolInfo()
      .then(setEngine)
      .catch((e) => setEngine({ path: String(e), version: "", ok: false }));
  }, []);

  const i18n = useMemo<I18n>(
    () => ({
      lang,
      t: (k, v) => translate(lang, k, v),
      setLang: (l) => {
        setLangState(l);
        saveLang(l);
      },
    }),
    [lang],
  );

  /** Open a project and remember it in the "recent" list. */
  function openProject(p: ProjectCreated) {
    setProject(p);
    setView("workspace");
    setRecent((prev) => {
      const name = p.root.split("/").pop() ?? p.yaml_path;
      const entry: Recent = { ...p, name };
      const next = [entry, ...prev.filter((r) => r.yaml_path !== p.yaml_path)].slice(0, MAX_RECENT);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }

  const title = project ? project.root.split("/").pop() ?? "" : "";

  return (
    <I18nContext.Provider value={i18n}>
      <div className="shell">
        <aside className="sidebar">
          <div className="brand">
            <span className="logo">⚒️</span>
            <div>
              <strong>TiptoiForge</strong>
              <small>{i18n.t("brand.tagline")}</small>
            </div>
          </div>

          <nav>
            <button className={`nav ${view === "new" ? "active" : ""}`} onClick={() => setView("new")}>
              ＋ {i18n.t("nav.new")}
            </button>
            <button
              className={`nav ${view === "workspace" ? "active" : ""}`}
              onClick={() => project && setView("workspace")}
              disabled={!project}
              title={project ? title : i18n.t("nav.openProjectHint")}
            >
              📖 {project ? title : i18n.t("nav.openProject")}
            </button>
            <button className={`nav ${view === "open" ? "active" : ""}`} onClick={() => setView("open")}>
              📂 {i18n.t("nav.openGme")}
            </button>
            <button className={`nav ${view === "debug" ? "active" : ""}`} onClick={() => setView("debug")}>
              🐞 {i18n.t("nav.debug")}
            </button>
            <button className={`nav ${view === "help" ? "active" : ""}`} onClick={() => setView("help")}>
              ❓ {i18n.t("nav.help")}
            </button>
          </nav>

          <select
            className="lang-select"
            value={lang}
            onChange={(e) => i18n.setLang(e.target.value as Lang)}
            title={i18n.t("lang.label")}
            aria-label={i18n.t("lang.label")}
          >
            {LANGS.map((l) => (
              <option key={l} value={l}>
                {l.toUpperCase()}
              </option>
            ))}
          </select>

          <div className="engine" title={engine?.path}>
            {engine?.ok ? (
              <>
                <span className="dot ok" />
                tttool {engine.version}
              </>
            ) : (
              <>
                <span className="dot ko" />
                tttool ?
              </>
            )}
          </div>
        </aside>

        <main className="content">
          {view === "new" && (
            <NewProject
              recent={recent}
              onOpenRecent={(p) => openProject(p)}
              onCreated={(p) => openProject(p)}
              onOpenExisting={(p) => openProject(p)}
            />
          )}
          {view === "workspace" && project && <Workspace key={project.yaml_path} project={project} />}
          {view === "open" && <OpenGme onOpenProject={(p) => openProject(p)} />}
          {view === "debug" && <DebugView />}
          {view === "help" && <HelpView />}
        </main>
      </div>
    </I18nContext.Provider>
  );
}

function HelpView() {
  const { t } = useI18n();
  const topics: [string, string][] = [
    ["help.q1", "help.a1"],
    ["help.q2", "help.a2"],
    ["help.q3", "help.a3"],
    ["help.q4", "help.a4"],
    ["help.q5", "help.a5"],
  ];
  return (
    <div className="help">
      <h2>{t("help.title")}</h2>
      <p className="muted small">{t("help.intro")}</p>
      {topics.map(([q, a]) => (
        <details key={q} className="qa">
          <summary>{t(q)}</summary>
          <p>{t(a)}</p>
        </details>
      ))}
    </div>
  );
}

// (useI18n is imported from ./lib/i18n and used by HelpView above.)
