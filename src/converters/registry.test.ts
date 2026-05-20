import { describe, it, expect } from "vitest";
import { registry, FORMATS } from "./index";

describe("converter registry", () => {
  it("registers the built-in adapters", () => {
    const ids = registry.all().map((a) => a.id).sort();
    expect(ids).toEqual(["heic-decode", "image-raster", "pdf-rasterize"].sort());
  });

  it("PDF input resolves to image outputs only (not back to PDF)", () => {
    const out = registry.outputsForInput(FORMATS.pdf).map((x) => x.output.id).sort();
    expect(out).toEqual(["jpeg", "png", "webp"]);
  });

  it("PNG input resolves to other image outputs (no identity)", () => {
    const out = registry.outputsForInput(FORMATS.png).map((x) => x.output.id).sort();
    expect(out).toEqual(["jpeg", "webp"]);
  });

  it("HEIC adapter accepts heic input", () => {
    const adapters = registry.findForInput(FORMATS.heic).map((a) => a.id);
    expect(adapters).toContain("heic-decode");
  });
});
