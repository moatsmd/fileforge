/**
 * Converter type contracts.
 *
 * Every converter module exports one or more `ConverterAdapter` objects and
 * registers them with the registry. Adapters are pure functions over Blobs,
 * with progress + cancellation, suitable for static client-side execution.
 */

export type FormatId = string; // e.g. "pdf", "png", "jpeg", "webp", "heic"

export interface FormatInfo {
  id: FormatId;
  label: string; // user-facing label, e.g. "PNG"
  mime: string; // canonical mime type
  extensions: string[]; // file extensions (lowercase, no dot)
}

export interface ConvertProgress {
  /** 0..1 overall progress */
  ratio: number;
  /** human-readable phase, e.g. "Rendering page 2 of 8" */
  message?: string;
}

export interface ConvertOptions {
  /** Output format chosen by the user (must be in adapter.outputs). */
  outputFormatId: FormatId;
  /** Quality 0..1 for lossy outputs (JPEG / WebP). Ignored otherwise. */
  quality?: number;
  /** Render scale for PDF page rasterisation. */
  pdfScale?: number;
  /** Page indices (1-based) for PDF rasterisation. Empty/undefined = all. */
  pdfPages?: number[];
  /** Abort signal — adapters MUST honour this. */
  signal?: AbortSignal;
  /** Progress callback. */
  onProgress?: (p: ConvertProgress) => void;
}

export interface ConvertResultFile {
  /** Suggested filename (no path) including extension. */
  name: string;
  blob: Blob;
}

export interface ConvertResult {
  /** One or more output files. PDF → many pages produces N images. */
  files: ConvertResultFile[];
}

export interface ConverterAdapter {
  id: string; // unique adapter id, e.g. "pdf-to-image"
  name: string; // display name
  description: string;
  /** Input formats this adapter accepts. */
  inputs: FormatInfo[];
  /** Output formats this adapter can produce. */
  outputs: FormatInfo[];
  /**
   * Optional readiness probe. Adapters that depend on optional libraries
   * (e.g. HEIC decoders) can return `false` here when the dependency isn't
   * loaded. The UI uses this to gate the adapter and explain how to enable it.
   */
  isAvailable?: () => boolean | Promise<boolean>;
  /** Optional notes shown in the UI when the adapter is gated / planned. */
  availabilityNote?: string;
  /** The actual conversion. */
  convert: (input: File, opts: ConvertOptions) => Promise<ConvertResult>;
}

export class ConvertError extends Error {
  constructor(message: string, public readonly cause?: unknown) {
    super(message);
    this.name = "ConvertError";
  }
}
