# FileForge

A modular, static, client-side file converter. Runs entirely in the browser —
no backend, no uploads, no storage. Built to be hosted as a flat bundle on
S3 + CloudFront (or any static host).

## Why

Most online converters demand that you hand them your files. FileForge inverts
that: the converter is the static site, and your files never leave the tab.
Every adapter is a plain TypeScript module that takes a `File` and returns a
`Blob`, so adding new conversions is a matter of writing one function.

## Status

| Adapter | Input | Outputs | Status |
| --- | --- | --- | --- |
| `image-raster` | PNG · JPEG · WebP | PNG · JPEG · WebP | Stable |
| `pdf-rasterize` | PDF | PNG · JPEG · WebP | Stable (per-page rasterisation via `pdfjs-dist`) |
| `heic-decode` | HEIC | PNG · JPEG · WebP | Optional — Safari uses native decode; other browsers require installing `heic2any` |

## Tech

- **Vite 5 + React 18 + TypeScript 5** — minimal, fast bundle.
- **Tailwind CSS 3** — design tokens layered on top via CSS custom properties.
- **pdfjs-dist 4** — Mozilla's portable PDF renderer; the worker is shipped as
  a hashed asset alongside the app bundle (no CDN dependency).
- Browser-native `createImageBitmap` + `Canvas.toBlob` for raster encoding.
- **No** localStorage, sessionStorage, IndexedDB, or cookies. Everything lives
  in component state for the lifetime of the tab.

## Quick start

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # → dist/
npm run preview      # serve the production bundle
npm test             # vitest unit tests for the registry
```

## Deploying to CloudFront / S3

The build output in `dist/` is a flat tree of hashed JS/CSS assets and a
single `index.html`. No server-side rendering, no API routes.

1. **Build:**
   ```bash
   npm run build
   ```
2. **Upload `dist/` to your S3 bucket:**
   ```bash
   aws s3 sync dist/ s3://your-bucket --delete \
     --cache-control "public, max-age=31536000, immutable" \
     --exclude index.html --exclude favicon.svg
   aws s3 cp dist/index.html s3://your-bucket/index.html \
     --cache-control "public, max-age=0, must-revalidate"
   aws s3 cp dist/favicon.svg s3://your-bucket/favicon.svg \
     --cache-control "public, max-age=86400"
   ```
   Hashed assets (`assets/index-<hash>.js`) get long-lived caching; `index.html`
   is always re-validated so deploys land instantly.

3. **CloudFront distribution:**
   - Origin: the S3 bucket (use origin access control, not public hosting).
   - Default root object: `index.html`.
   - Behaviour: `Viewer Protocol Policy = Redirect HTTP to HTTPS`,
     `Compress objects automatically = Yes`.
   - Single-page-app fallback: add a CloudFront Function or custom error
     response that returns `/index.html` (status 200) for 403 / 404 from S3.
     (Strictly optional — FileForge is single-page with no client routing.)

4. **Invalidate** `/index.html` on every deploy:
   ```bash
   aws cloudfront create-invalidation --distribution-id <ID> --paths "/index.html"
   ```

5. **Recommended security headers** (set via a CloudFront response-headers
   policy):
   - `Cross-Origin-Opener-Policy: same-origin`
   - `Cross-Origin-Embedder-Policy: require-corp` *(only if you adopt WASM
     decoders that need `SharedArrayBuffer`; not required for the default
     bundle).*
   - `Content-Security-Policy: default-src 'self'; img-src 'self' blob: data:; worker-src 'self' blob:; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; connect-src 'self'`

   Object URLs (`blob:`) are used for downloads and the pdf.js worker, so
   `blob:` must be allowed under `worker-src` and `img-src`.

## Browser support

The app targets evergreen Chromium, Firefox, and Safari.

| Feature | Required | Fallback |
| --- | --- | --- |
| `createImageBitmap` | All image conversions | Hard requirement; the adapter probes and disables itself if missing. |
| `Canvas.toBlob` (PNG, JPEG, WebP) | All raster encoding | WebP support is universal on modern browsers; older Safari builds may need polyfilling. |
| Web Workers (ES modules) | PDF rasterisation | pdf.js requires a worker; without it the PDF adapter is gated off. |
| HEIC decode (`createImageBitmap`) | HEIC adapter | Safari only. Install `heic2any` to enable everywhere. |

The app sets `data-theme` on `<html>` and respects `prefers-color-scheme` on
first load. The theme toggle persists for the session only (no storage).

## Architecture

```
src/
├── App.tsx                 — top-level layout: header, dropzone, queue, adapters grid
├── main.tsx                — React entry + side-effect import of the converter registry
├── components/
│   ├── DropZone.tsx        — drag-and-drop + keyboard-accessible file picker
│   ├── Logo.tsx            — inline SVG mark
│   └── QueueRow.tsx        — per-file row with output picker, progress, downloads
├── converters/
│   ├── types.ts            — ConverterAdapter contract
│   ├── formats.ts          — canonical format catalog (mime, extensions, label)
│   ├── registry.ts         — runtime registry; routes inputs → adapters
│   ├── image.ts            — PNG/JPEG/WebP via canvas
│   ├── pdf.ts              — PDF pages → images via pdfjs-dist
│   ├── heic.ts             — HEIC adapter (Safari native or optional heic2any)
│   ├── registry.test.ts    — vitest unit tests
│   └── index.ts            — registers all adapters
├── hooks/useTheme.ts       — in-memory dark/light theme controller
├── lib/format.ts           — byte formatting helper
├── queue/
│   ├── types.ts            — QueueItem model
│   └── useQueue.ts         — React state hook for the file queue
└── styles/base.css         — design tokens, base reset, Tailwind layers
```

### The converter contract

Every adapter implements:

```ts
interface ConverterAdapter {
  id: string;
  name: string;
  description: string;
  inputs: FormatInfo[];
  outputs: FormatInfo[];
  isAvailable?: () => boolean | Promise<boolean>;
  availabilityNote?: string;
  convert(input: File, opts: ConvertOptions): Promise<ConvertResult>;
}
```

`ConvertOptions` carries the chosen output format, quality, page selection
(for PDF), an `AbortSignal`, and an `onProgress` callback. `ConvertResult`
returns one or more output blobs — PDF → image fan-out is just `files: [...]`.

### Adding a new converter

1. Create `src/converters/<your-converter>.ts` and export a `ConverterAdapter`.
2. If you need a new format (DOCX, SVG, etc.), add an entry to `FORMATS` in
   `src/converters/formats.ts` with its canonical MIME and extensions.
3. Register the adapter in `src/converters/index.ts`:
   ```ts
   import { yourAdapter } from "./your-converter";
   registry.register(yourAdapter);
   ```
4. The UI picks up the adapter automatically — the dropzone accepts any
   registered input format and the queue offers all reachable outputs.
5. Write a smoke test in `src/converters/<your-converter>.test.ts` if your
   adapter has non-trivial logic.

If your adapter depends on a heavy or optional library, implement
`isAvailable()` and `availabilityNote`. The UI renders the note and disables
the **Convert** button for files routed to a gated adapter, so users see
clearly that the conversion is planned but not currently runnable.

### Portable library choices

The bias is toward **portable, dependency-free** primitives:

- **PDF:** `pdfjs-dist` is Mozilla-maintained, ships its own worker, and runs
  on every evergreen browser. Alternatives considered: `mupdf-wasm` (smaller
  but less mature TS surface) and `pdf-lib` (write-only — can't rasterise).
- **Images:** browser built-ins (`createImageBitmap`, `Canvas.toBlob`) cover
  PNG / JPEG / WebP losslessly. AVIF encode is not yet universal — see
  "Future work".
- **HEIC:** `heic2any` (libheif compiled to JS) is the most portable option
  (~1 MB gzipped). `@saschazar/wasm-heif` is leaner but needs explicit WASM
  loading. Native Safari decoding is preferred when available.

### HEIC: next steps

The HEIC adapter ships **disabled by default** outside Safari. To enable
cross-browser HEIC:

1. Install the optional dependency:
   ```bash
   npm install heic2any
   ```
2. Rebuild — no other code changes needed. The adapter probes for the
   module at runtime via a dynamic `import()` that the bundler leaves
   unresolved when the package is absent.
3. Optional: swap to `libheif-js` directly if you want streaming decode or
   need to avoid the `heic2any` wrapper's `Blob`-only API.
4. If you adopt a WASM decoder that uses threads, add the COOP/COEP headers
   listed under "CloudFront / S3" so `SharedArrayBuffer` is enabled.

The adapter exposes `availabilityNote` so users in unsupported browsers see
a clear message instead of a silent failure.

## Privacy

- No analytics, no third-party scripts, no telemetry.
- No `localStorage`, `sessionStorage`, `IndexedDB`, or cookies are set.
- Files are held in memory only and dropped when the tab is closed.
- Output blobs are released (`URL.revokeObjectURL`) when a queue item is
  removed or the queue is cleared.

## Future work

- AVIF output (Chrome encodes via `Canvas.toBlob` with `image/avif` — Firefox
  and Safari lag; gate behind feature detection).
- Image resize / strip-EXIF options (UI plumbing is in place via
  `ConvertOptions`).
- Office formats (DOCX → PDF) via `docx-preview` + print-to-PDF or a WASM
  build of LibreOffice. Heavy — almost certainly belongs in a separate route.
- Drag-to-reorder the queue and per-item output overrides (registry already
  supports this; the UI defaults to one output per input today).

## Licence

MIT.
