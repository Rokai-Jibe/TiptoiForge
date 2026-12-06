import { useEffect, useRef } from "react";
import { EditorView, keymap } from "@codemirror/view";
import { EditorState } from "@codemirror/state";
import { defaultKeymap, indentWithTab } from "@codemirror/commands";
import { yaml } from "@codemirror/lang-yaml";
import { linter, lintGutter } from "@codemirror/lint";
import { syntaxHighlighting, HighlightStyle } from "@codemirror/language";
import { tags } from "@lezer/highlight";
import type { Diagnostic } from "../lib/yaml-validate";

type Props = {
  value: string;
  onChange: (v: string) => void;
  diagnostics: Diagnostic[];
};

const theme = HighlightStyle.define([
  { tag: tags.keyword, color: "#4f8cff" },
  { tag: tags.atom, color: "#4f8cff" },
  { tag: tags.number, color: "#43c98a" },
  { tag: tags.string, color: "#e8b45a" },
  { tag: tags.quote, color: "#e8b45a" },
  { tag: tags.comment, color: "#5b6178", fontStyle: "italic" },
  { tag: tags.meta, color: "#8b91a7" },
]);

/** Convert 0-based line indices to character positions, clamped to the doc. */
function toPositions(state: EditorState, diags: Diagnostic[]) {
  return diags.map((d) => {
    const line = state.doc.line(Math.min(Math.max(d.from + 1, 1), state.doc.lines));
    return {
      from: line.from,
      to: Math.min(line.from + 1, state.doc.length),
      message: d.message,
      severity: d.severity,
    };
  });
}

export function YamlEditor({ value, onChange, diagnostics }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const diagsRef = useRef(diagnostics);
  diagsRef.current = diagnostics;

  useEffect(() => {
    if (!ref.current) return;
    const state = EditorState.create({
      doc: value,
      extensions: [
        yaml(),
        keymap.of([...defaultKeymap, indentWithTab]),
        EditorView.lineWrapping,
        syntaxHighlighting(theme),
        linter((view) => toPositions(view.state, diagsRef.current), { delay: 400 }),
        lintGutter(),
        EditorView.updateListener.of((u) => {
          if (u.docChanged) onChange(u.state.doc.toString());
        }),
        EditorView.theme({
          "&": { height: "100%", fontSize: "13px" },
          ".cm-scroller": { fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", lineHeight: "1.55" },
          ".cm-content": { padding: "8px 0" },
          ".cm-gutter": { background: "transparent", color: "#5b6178" },
          ".cm-cursor": { borderLeftColor: "#4f8cff" },
          "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-selection":
            { backgroundColor: "#2a3350 !important" },
        }),
      ],
    });
    const view = new EditorView({ state, parent: ref.current });
    viewRef.current = view;
    return () => view.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync external value changes (e.g. opening another file) into the editor.
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const cur = view.state.doc.toString();
    if (cur !== value) {
      view.dispatch({ changes: { from: 0, to: cur.length, insert: value } });
    }
  }, [value]);

  return <div ref={ref} className="editor" />;
}
