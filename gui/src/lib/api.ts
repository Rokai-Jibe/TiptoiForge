// Typed wrappers around the Tauri backend commands.
import { invoke } from "@tauri-apps/api/core";

export type TttoolInfo = { path: string; version: string; ok: boolean };
export type RunResult = { status: number; stdout: string; stderr: string };
export type DirEntry = { name: string; is_dir: boolean; size: number };
export type ProjectCreated = { yaml_path: string; audio_dir: string; root: string };

export const api = {
  tttoolInfo: () => invoke<TttoolInfo>("tttool_info"),
  assemble: (yamlPath: string, outputPath?: string, noDate?: boolean) =>
    invoke<RunResult>("gme_assemble", {
      yamlPath,
      outputPath: outputPath ?? null,
      noDate: noDate ?? false,
    }),  gmeInfo: (gmePath: string) => invoke<RunResult>("gme_info", { gmePath }),
  gmeExport: (gmePath: string) => invoke<RunResult>("gme_export", { gmePath }),
  gmeLint: (gmePath: string) => invoke<RunResult>("gme_lint", { gmePath }),
  gmeSetLanguage: (gmePath: string, language?: string, empty?: boolean) =>
    invoke<RunResult>("gme_set_language", {
      gmePath,
      language: language ?? null,
      empty: empty ?? false,
    }),
  gmeSetProductId: (gmePath: string, newId: number) =>
    invoke<RunResult>("gme_set_product_id", { gmePath, newId }),
  gmeMedia: (gmePath: string) => invoke<RunResult>("gme_media", { gmePath }),
  debugCreate: (productId: number, outDir: string) =>
    invoke<RunResult>("debug_create", { productId, outDir }),
  oidCodes: (
    yamlPath: string,
    imageFormat?: string,
    codeDim?: string,
    dpi?: number,
    pixelSize?: number,
    cwd?: string,
  ) =>
    invoke<RunResult>("oid_codes", {
      yamlPath,
      imageFormat: imageFormat ?? null,
      codeDim: codeDim ?? null,
      dpi: dpi ?? null,
      pixelSize: pixelSize ?? null,
      cwd: cwd ?? null,
    }),
  oidTable: (
    yamlPath: string,
    outputPath?: string,
    imageFormat?: string,
    codeDim?: string,
    dpi?: number,
    pixelSize?: number,
    cwd?: string,
  ) =>
    invoke<RunResult>("oid_table", {
      yamlPath,
      outputPath: outputPath ?? null,
      imageFormat: imageFormat ?? null,
      codeDim: codeDim ?? null,
      dpi: dpi ?? null,
      pixelSize: pixelSize ?? null,
      cwd: cwd ?? null,
    }),

  fsReadText: (path: string) => invoke<string>("fs_read_text", { path }),
  fsWriteText: (path: string, content: string) =>
    invoke<void>("fs_write_text", { path, content }),
  fsExists: (path: string) => invoke<boolean>("fs_exists", { path }),
  fsCreateDirAll: (path: string) => invoke<void>("fs_create_dir_all", { path }),
  fsReadDir: (path: string) => invoke<DirEntry[]>("fs_read_dir", { path }),
  fsCopy: (src: string, dst: string) => invoke<void>("fs_copy", { src, dst }),
  projectCreate: (root: string, name: string, productId: number, audioDirName: string, lang: string) =>
    invoke<ProjectCreated>("project_create", { root, name, productId, audioDirName, lang }),
};
