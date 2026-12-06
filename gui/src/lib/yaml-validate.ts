// Minimal YAML validation for TiptoiForge project files.
// Diagnostics are produced with translated messages (the translator `t`
// is injected so validation follows the current UI language).
import { parse } from "yaml";
import type { Formatter } from "./i18n";

export type Diagnostic = {
  from: number; // line index (0-based)
  message: string;
  severity: "error" | "warning";
};

const AUDIO_EXTS = [".ogg", ".wav", ".mp3", ".flac"];

export function validateTiptoiYaml(text: string, t: Formatter): Diagnostic[] {
  const diags: Diagnostic[] = [];
  let doc: unknown;
  try {
    doc = parse(text);
  } catch (e) {
    const err = e as { linePos?: number; message?: string };
    diags.push({
      from: err.linePos ?? 0,
      message: t("v.yamlInvalid", { msg: err.message ?? String(e) }),
      severity: "error",
    });
    return diags;
  }

  if (doc === null || typeof doc !== "object") {
    diags.push({ from: 0, message: t("v.emptyDoc"), severity: "error" });
    return diags;
  }

  const o = doc as Record<string, unknown>;

  // product-id
  if (!("product-id" in o)) {
    diags.push({ from: 0, message: t("v.pidMissing"), severity: "error" });
  } else if (typeof o["product-id"] !== "number" || o["product-id"] < 0 || o["product-id"] > 9999) {
    diags.push({ from: 0, message: t("v.pidInvalid"), severity: "error" });
  } else if ((o["product-id"] as number) < 900 || (o["product-id"] as number) > 950) {
    diags.push({ from: 0, message: t("v.pidHint"), severity: "warning" });
  }

  // scripts
  if ("scripts" in o) {
    const scripts = o["scripts"];
    if (typeof scripts !== "object" || scripts === null || Array.isArray(scripts)) {
      diags.push({ from: 0, message: t("v.scriptsInvalid"), severity: "error" });
    } else {
      for (const [key, val] of Object.entries(scripts as Record<string, unknown>)) {
        if (Array.isArray(val)) {
          for (const item of val) {
            if (typeof item === "string" && !/^[A-Z]\(.*\)$/.test(item.trim()) && !/^[A-Z]$/.test(item.trim())) {
              diags.push({
                from: 0,
                message: t("v.actionBad", { key, item }),
                severity: "warning",
              });
            }
          }
        } else if (typeof val === "string") {
          // single-line script, allowed since 1.8
        } else {
          diags.push({ from: 0, message: t("v.scriptVal", { key }), severity: "error" });
        }
      }
    }
  } else {
    diags.push({ from: 0, message: t("v.noScripts"), severity: "warning" });
  }

  // welcome
  if ("welcome" in o) {
    const w = o["welcome"];
    if (typeof w !== "string" || w.trim() === "") {
      diags.push({ from: 0, message: t("v.welcomeInvalid"), severity: "error" });
    }
  }

  // media-path
  if ("media-path" in o && (typeof o["media-path"] !== "string" || !o["media-path"].includes("%s"))) {
    diags.push({ from: 0, message: t("v.mediaPath"), severity: "warning" });
  }

  // scriptcodes
  if ("scriptcodes" in o) {
    const sc = o["scriptcodes"];
    if (typeof sc !== "object" || sc === null || Array.isArray(sc)) {
      diags.push({ from: 0, message: t("v.scriptcodesInvalid"), severity: "error" });
    }
  }

  return diags;
}

/**
 * Audio-file base names (without extension) that a YAML actually expects on
 * disk, honouring `media-path`:
 *
 * - `media-path: audio/%s`    + `P(bonjour)`  → `bonjour`
 * - `media-path: media/x_%s`  + `P(0)`        → `x_0`   (the GME-export case)
 *
 * tttool resolves `media-path` (replacing `%s` with the sound name) and then
 * probes the common extensions, so there is exactly one base name per sound.
 */
export function expectedAudioNames(text: string): Set<string> {
  const refs = referencedAudioNames(text);
  let mediaPath = "";
  try {
    const doc = parse(text);
    if (doc && typeof doc === "object") {
      const mp = (doc as Record<string, unknown>)["media-path"];
      if (typeof mp === "string") mediaPath = mp;
    }
  } catch {
    /* best effort */
  }

  const out = new Set<string>();
  for (const r of refs) {
    const resolved =
      mediaPath.includes("%s") ? mediaPath.replace(/%s/g, r) : r;
    out.add(basenameNoExt(resolved));
  }
  return out;
}

function basenameNoExt(p: string): string {
  const name = p.split(/[\\/]/).pop() ?? p;
  for (const ext of AUDIO_EXTS) {
    if (name.toLowerCase().endsWith(ext)) return name.slice(0, -ext.length);
  }
  return name;
}

/** Names of audio files referenced by the yaml (welcome + all P(...) in scripts). */
export function referencedAudioNames(text: string): Set<string> {
  const names = new Set<string>();
  try {
    const doc = parse(text);
    if (doc && typeof doc === "object") {
      const o = doc as Record<string, unknown>;
      const add = (v: unknown) => {
        if (typeof v === "string")
          v.split(",").map((s) => s.trim()).filter(Boolean).forEach((n) => names.add(n));
      };
      add(o["welcome"]);
      const scripts = o["scripts"];
      if (scripts && typeof scripts === "object") {
        for (const val of Object.values(scripts as Record<string, unknown>)) {
          const items = Array.isArray(val) ? val : [val];
          for (const item of items) {
            if (typeof item === "string") {
              for (const m of item.matchAll(/P\(([^)]+)\)/g)) {
                for (const n of m[1].split(",").map((s) => s.trim()).filter(Boolean)) {
                  names.add(n);
                }
              }
            }
          }
        }
      }
    }
  } catch {
    /* unparsable — regex fallback only */
  }
  for (const m of text.matchAll(/P\(([^)]+)\)/g)) {
    for (const n of m[1].split(",").map((s) => s.trim()).filter(Boolean)) names.add(n);
  }
  return names;
}

export { AUDIO_EXTS };
