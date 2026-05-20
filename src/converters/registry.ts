import type { ConverterAdapter, FormatInfo } from "./types";

/**
 * Converter registry.
 *
 * Adapters self-register at module load. To add a new converter, create a
 * module under `src/converters/<name>.ts`, export an adapter, and import the
 * module from `src/converters/index.ts`.
 */
class Registry {
  private adapters: ConverterAdapter[] = [];

  register(adapter: ConverterAdapter): void {
    if (this.adapters.some((a) => a.id === adapter.id)) {
      throw new Error(`Duplicate converter adapter id: ${adapter.id}`);
    }
    this.adapters.push(adapter);
  }

  all(): ConverterAdapter[] {
    return [...this.adapters];
  }

  /** Adapters that can accept the given input format. */
  findForInput(input: FormatInfo): ConverterAdapter[] {
    return this.adapters.filter((a) => a.inputs.some((f) => f.id === input.id));
  }

  /** All output formats reachable from this input across all adapters. */
  outputsForInput(input: FormatInfo): { adapter: ConverterAdapter; output: FormatInfo }[] {
    const results: { adapter: ConverterAdapter; output: FormatInfo }[] = [];
    for (const a of this.findForInput(input)) {
      for (const o of a.outputs) {
        // Skip identity outputs (no-op).
        if (o.id === input.id) continue;
        results.push({ adapter: a, output: o });
      }
    }
    return results;
  }
}

export const registry = new Registry();
