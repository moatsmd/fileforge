import type { FormatInfo } from "./types";

/** Canonical format catalog. Adapters reference entries by id. */
export const FORMATS = {
  pdf:  { id: "pdf",  label: "PDF",  mime: "application/pdf", extensions: ["pdf"] },
  png:  { id: "png",  label: "PNG",  mime: "image/png",       extensions: ["png"] },
  jpeg: { id: "jpeg", label: "JPEG", mime: "image/jpeg",      extensions: ["jpg", "jpeg"] },
  webp: { id: "webp", label: "WebP", mime: "image/webp",      extensions: ["webp"] },
  heic: { id: "heic", label: "HEIC", mime: "image/heic",      extensions: ["heic", "heif"] },
} as const satisfies Record<string, FormatInfo>;

export type FormatId = keyof typeof FORMATS;

export function formatFromFile(file: File): FormatInfo | null {
  const ext = (file.name.split(".").pop() || "").toLowerCase();
  for (const fmt of Object.values(FORMATS) as FormatInfo[]) {
    if (fmt.mime === file.type) return fmt;
    if ((fmt.extensions as readonly string[]).includes(ext)) return fmt;
  }
  return null;
}

export function extensionFor(fmt: FormatInfo): string {
  return fmt.extensions[0];
}
