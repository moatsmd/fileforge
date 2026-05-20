import type { ConverterAdapter, FormatInfo, ConvertResultFile } from "@/converters/types";

export type QueueStatus = "pending" | "ready" | "running" | "done" | "error" | "cancelled";

export interface QueueItem {
  id: string;
  file: File;
  inputFormat: FormatInfo | null; // null = unsupported
  /** Available adapters for this input (computed at add time). */
  adapter: ConverterAdapter | null;
  /** Currently selected output format id, must be in adapter.outputs. */
  outputFormatId: string | null;
  /** 0..1 */
  progress: number;
  progressMessage?: string;
  status: QueueStatus;
  error?: string;
  /** Produced outputs, with object URLs for download. */
  outputs?: { name: string; url: string; size: number; blob: Blob }[];
  /** Bytes total of original file. */
  size: number;
  /** Whether the adapter is currently available (probed asynchronously). */
  adapterAvailable: boolean;
  /** Note shown when the adapter is gated. */
  adapterNote?: string;
  /** AbortController for the running conversion. */
  abort?: AbortController;
}

export interface QueueItemInit {
  file: File;
  inputFormat: FormatInfo | null;
  adapter: ConverterAdapter | null;
  outputFormatId: string | null;
  adapterAvailable: boolean;
  adapterNote?: string;
}

export function makeItem(init: QueueItemInit): QueueItem {
  return {
    id: crypto.randomUUID(),
    file: init.file,
    size: init.file.size,
    inputFormat: init.inputFormat,
    adapter: init.adapter,
    outputFormatId: init.outputFormatId,
    progress: 0,
    status: init.adapter && init.outputFormatId && init.adapterAvailable ? "ready" : "pending",
    adapterAvailable: init.adapterAvailable,
    adapterNote: init.adapterNote,
  };
}

export type QueueResultFile = ConvertResultFile;
