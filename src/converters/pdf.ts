/**
 * PDF → PNG / JPEG / WebP adapter via pdfjs-dist.
 *
 * Each page is rasterised at `pdfScale` (default 2x) into a Canvas and encoded
 * to the chosen image format. Multi-page PDFs produce N output files, one per
 * page, named `<basename>-p<NN>.<ext>`.
 *
 * Worker:
 *   We instantiate the pdf.js worker via Vite's `?worker` import, so the
 *   bundler ships it as a separate, fingerprinted asset under /assets/. This
 *   keeps the worker fully self-hosted on CloudFront/S3 (no CDN required).
 */
import * as pdfjs from "pdfjs-dist";
// Vite-managed worker: shipped as a hashed asset alongside the app bundle.
import PdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?worker";

import { ConvertError, type ConverterAdapter, type ConvertOptions, type ConvertResult, type ConvertResultFile } from "./types";
import { FORMATS, extensionFor } from "./formats";

// Configure the worker exactly once.
let workerConfigured = false;
function ensureWorker(): void {
  if (workerConfigured) return;
  // pdfjs-dist v4 expects `workerPort` (a Worker instance) or `workerSrc` (URL).
  (pdfjs.GlobalWorkerOptions as { workerPort: Worker }).workerPort = new PdfWorker();
  workerConfigured = true;
}

const MIME_FOR: Record<string, string> = {
  png: "image/png",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new ConvertError(`PDF encoder returned no data for ${mime}`))),
      mime,
      quality,
    );
  });
}

export const pdfAdapter: ConverterAdapter = {
  id: "pdf-rasterize",
  name: "PDF → PNG / JPEG / WebP",
  description: "Rasterise each PDF page with pdf.js. Pages are rendered locally in your browser at the chosen scale.",
  inputs: [FORMATS.pdf],
  outputs: [FORMATS.png, FORMATS.jpeg, FORMATS.webp],
  isAvailable: () => typeof Worker !== "undefined",

  async convert(input: File, opts: ConvertOptions): Promise<ConvertResult> {
    ensureWorker();
    const outFmt = FORMATS[opts.outputFormatId as keyof typeof FORMATS];
    if (!outFmt || !MIME_FOR[outFmt.id]) {
      throw new ConvertError(`PDF adapter cannot output ${opts.outputFormatId}`);
    }
    const mime = MIME_FOR[outFmt.id];
    const scale = opts.pdfScale ?? 2;

    opts.onProgress?.({ ratio: 0.02, message: "Reading PDF…" });
    const buf = await input.arrayBuffer();
    if (opts.signal?.aborted) throw new ConvertError("Aborted");

    const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buf), disableAutoFetch: true });
    let doc;
    try {
      doc = await loadingTask.promise;
    } catch (e) {
      throw new ConvertError("Could not open PDF — file may be corrupt or password-protected.", e);
    }

    try {
      const total = doc.numPages;
      const pages = (opts.pdfPages?.length ? opts.pdfPages : range(1, total)).filter((p) => p >= 1 && p <= total);
      if (pages.length === 0) throw new ConvertError("No valid pages to render.");

      const baseName = input.name.replace(/\.[^.]+$/, "");
      const files: ConvertResultFile[] = [];
      const pad = String(total).length;

      for (let i = 0; i < pages.length; i++) {
        if (opts.signal?.aborted) throw new ConvertError("Aborted");
        const pageNum = pages[i];
        opts.onProgress?.({
          ratio: 0.05 + 0.9 * (i / pages.length),
          message: `Rendering page ${pageNum} of ${total}`,
        });

        const page = await doc.getPage(pageNum);
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new ConvertError("Could not acquire 2D canvas context.");
        if (outFmt.id === "jpeg") {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        // The `canvas` field is required in pdf.js v4 typings only on some versions; cast loosely.
        await page.render({ canvasContext: ctx, viewport } as Parameters<typeof page.render>[0]).promise;

        const blob = await canvasToBlob(canvas, mime, opts.quality);
        const suffix = pages.length === 1 ? "" : `-p${String(pageNum).padStart(pad, "0")}`;
        files.push({ name: `${baseName}${suffix}.${extensionFor(outFmt)}`, blob });

        // Release page resources to keep memory bounded for large PDFs.
        page.cleanup();
      }

      opts.onProgress?.({ ratio: 1, message: "Done" });
      return { files };
    } finally {
      // Best-effort cleanup; ignore errors during teardown.
      try { await doc.cleanup(); } catch { /* noop */ }
      try { await doc.destroy(); } catch { /* noop */ }
    }
  },
};

function range(a: number, b: number): number[] {
  const out: number[] = [];
  for (let i = a; i <= b; i++) out.push(i);
  return out;
}
