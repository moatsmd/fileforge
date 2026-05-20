/**
 * Converter registration entrypoint.
 *
 * Adding a new converter:
 *   1. Create `src/converters/<name>.ts` exporting a `ConverterAdapter`.
 *   2. Import + register it here.
 *   3. Reference any new format in `src/converters/formats.ts`.
 *
 * The registry is the single source of truth for what the UI can offer.
 */
import { registry } from "./registry";
import { imageAdapter } from "./image";
import { pdfAdapter } from "./pdf";
import { heicAdapter } from "./heic";

registry.register(imageAdapter);
registry.register(pdfAdapter);
registry.register(heicAdapter);

export { registry };
export type { ConverterAdapter, FormatInfo, ConvertOptions, ConvertResult, ConvertProgress, ConvertResultFile } from "./types";
export { ConvertError } from "./types";
export { FORMATS, formatFromFile, extensionFor } from "./formats";
export type { FormatId } from "./formats";
