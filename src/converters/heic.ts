/**
 * HEIC adapter — gated / optional.
 *
 * HEIC (HEIF) decoding is not supported by `createImageBitmap` in most
 * browsers (Safari supports it natively; Chrome / Firefox do not). To enable
 * cross-browser HEIC decoding we need an optional WASM dependency such as:
 *
 *   - `heic2any`         (lightweight wrapper around libheif-js)
 *   - `libheif-js` / `@saschazar/wasm-heif`  (raw libheif-wasm bindings)
 *
 * Adding the dependency is intentionally **not** part of the base bundle — it
 * ships ~1 MB of WASM and isn't relevant to most users. To enable:
 *
 *   1. `npm install heic2any`
 *   2. Uncomment the dynamic import below.
 *   3. The adapter will self-enable via `isAvailable()`.
 *
 * Until then, the adapter falls back to a Safari-only path that uses the
 * browser's native `createImageBitmap` support (which works in Safari and
 * recent iOS / iPadOS WebKit builds). In other browsers, `isAvailable()`
 * returns false and the UI shows a clear "planned dependency" note.
 */
import { ConvertError, type ConverterAdapter, type ConvertOptions, type ConvertResult } from "./types";
import { FORMATS, extensionFor } from "./formats";

const MIME_FOR: Record<string, string> = {
  png: "image/png",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

// Cache for the optional decoder once probed.
type Heic2Any = (opts: { blob: Blob; toType?: string; quality?: number }) => Promise<Blob | Blob[]>;
let heic2anyPromise: Promise<Heic2Any | null> | null = null;

function tryLoadHeic2Any(): Promise<Heic2Any | null> {
  if (heic2anyPromise) return heic2anyPromise;
  heic2anyPromise = (async () => {
    // The dependency is intentionally optional — see file header. We build the
    // module specifier from a variable so Vite/Rollup leaves it unresolved at
    // build time and we can fail soft if the package isn't installed.
    const specifier = (["heic2any"] as const)[0];
    try {
      const mod = await import(/* @vite-ignore */ specifier);
      return ((mod as { default?: Heic2Any }).default ?? (mod as unknown)) as Heic2Any;
    } catch {
      return null;
    }
  })();
  return heic2anyPromise;
}

async function probeNativeHeic(): Promise<boolean> {
  // Try to decode a tiny synthetic HEIC header. Cheap negative-only probe:
  // we just feature-detect whether the browser advertises image/heic.
  // (A positive probe requires a real sample, which we don't ship.)
  if (typeof createImageBitmap !== "function") return false;
  // Safari is currently the only major browser with native HEIC decode.
  // We detect heuristically — Safari includes "Safari" but not "Chrome".
  const ua = navigator.userAgent;
  return /^((?!chrome|android).)*safari/i.test(ua);
}

export const heicAdapter: ConverterAdapter = {
  id: "heic-decode",
  name: "HEIC → PNG / JPEG / WebP",
  description: "Decode Apple HEIC photos. Uses native browser decoding in Safari, or the optional heic2any WASM library elsewhere.",
  inputs: [FORMATS.heic],
  outputs: [FORMATS.png, FORMATS.jpeg, FORMATS.webp],
  availabilityNote:
    "Cross-browser HEIC requires the optional `heic2any` (or `libheif-js`) dependency. Run `npm install heic2any` to enable, or open in Safari for native decoding.",

  async isAvailable() {
    const lib = await tryLoadHeic2Any();
    if (lib) return true;
    return probeNativeHeic();
  },

  async convert(input: File, opts: ConvertOptions): Promise<ConvertResult> {
    const outFmt = FORMATS[opts.outputFormatId as keyof typeof FORMATS];
    if (!outFmt || !MIME_FOR[outFmt.id]) {
      throw new ConvertError(`HEIC adapter cannot output ${opts.outputFormatId}`);
    }
    const mime = MIME_FOR[outFmt.id];

    opts.onProgress?.({ ratio: 0.05, message: "Decoding HEIC…" });
    let decoded: Blob;

    const lib = await tryLoadHeic2Any();
    if (lib) {
      try {
        const out = await lib({ blob: input, toType: mime, quality: opts.quality ?? 0.92 });
        decoded = Array.isArray(out) ? out[0] : out;
      } catch (e) {
        throw new ConvertError("heic2any failed to decode this file.", e);
      }
    } else if (await probeNativeHeic()) {
      // Safari path: decode via createImageBitmap, then re-encode with canvas.
      let bitmap: ImageBitmap;
      try {
        bitmap = await createImageBitmap(input);
      } catch (e) {
        throw new ConvertError("Safari could not decode this HEIC file natively.", e);
      }
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new ConvertError("Could not acquire 2D canvas context.");
      if (outFmt.id === "jpeg") {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(bitmap, 0, 0);
      bitmap.close?.();
      decoded = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new ConvertError("Encoder returned no data"))),
          mime,
          opts.quality,
        ),
      );
    } else {
      throw new ConvertError(
        "HEIC decoding isn't available in this browser. Install `heic2any` or use Safari.",
      );
    }

    if (opts.signal?.aborted) throw new ConvertError("Aborted");
    opts.onProgress?.({ ratio: 1, message: "Done" });

    const baseName = input.name.replace(/\.[^.]+$/, "");
    return { files: [{ name: `${baseName}.${extensionFor(outFmt)}`, blob: decoded }] };
  },
};
