/**
 * Image converter adapter — PNG / JPEG / WebP via browser Canvas + ImageBitmap.
 *
 * All work happens on the main thread using built-in browser APIs; no external
 * libraries required. We prefer `createImageBitmap` because it decodes off the
 * main thread when supported and yields a directly drawable bitmap.
 *
 * Quality:
 *   - JPEG / WebP honour `quality` (0..1).
 *   - PNG is lossless; `quality` is ignored.
 *
 * Limitations:
 *   - Browsers cap canvas dimensions (~16,384px on most desktops, lower on
 *     mobile Safari). Files exceeding the cap will throw a ConvertError.
 *   - Animated formats are not preserved (single frame only).
 */
import { ConvertError, type ConverterAdapter, type ConvertOptions, type ConvertResult } from "./types";
import { FORMATS, extensionFor } from "./formats";

const MIME_FOR: Record<string, string> = {
  png: "image/png",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

async function decodeToBitmap(file: File): Promise<ImageBitmap> {
  if (typeof createImageBitmap !== "function") {
    throw new ConvertError("This browser doesn't support createImageBitmap.");
  }
  try {
    return await createImageBitmap(file);
  } catch (e) {
    throw new ConvertError("Could not decode image — file may be corrupt or in an unsupported variant.", e);
  }
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new ConvertError(`Encoder returned no data for ${mime}`))),
      mime,
      quality,
    );
  });
}

export const imageAdapter: ConverterAdapter = {
  id: "image-raster",
  name: "Image → PNG / JPEG / WebP",
  description: "Re-encode raster images using your browser's built-in image pipeline. Fully offline.",
  inputs: [FORMATS.png, FORMATS.jpeg, FORMATS.webp],
  outputs: [FORMATS.png, FORMATS.jpeg, FORMATS.webp],
  isAvailable: () => typeof createImageBitmap === "function",

  async convert(input: File, opts: ConvertOptions): Promise<ConvertResult> {
    const outFmt = FORMATS[opts.outputFormatId as keyof typeof FORMATS];
    if (!outFmt) throw new ConvertError(`Unknown output format ${opts.outputFormatId}`);
    const mime = MIME_FOR[outFmt.id];
    if (!mime) throw new ConvertError(`Image adapter cannot output ${outFmt.id}`);

    opts.onProgress?.({ ratio: 0.05, message: "Decoding image…" });
    const bitmap = await decodeToBitmap(input);
    if (opts.signal?.aborted) throw new ConvertError("Aborted");

    opts.onProgress?.({ ratio: 0.45, message: "Re-encoding…" });
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new ConvertError("Could not acquire 2D canvas context.");
    // For JPEG (no alpha) paint a white background to avoid black where alpha was.
    if (outFmt.id === "jpeg") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close?.();

    const blob = await canvasToBlob(canvas, mime, opts.quality);
    if (opts.signal?.aborted) throw new ConvertError("Aborted");
    opts.onProgress?.({ ratio: 1, message: "Done" });

    const baseName = input.name.replace(/\.[^.]+$/, "");
    return { files: [{ name: `${baseName}.${extensionFor(outFmt)}`, blob }] };
  },
};
