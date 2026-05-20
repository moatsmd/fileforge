import { useCallback, useState } from "react";
import { registry } from "@/converters";
import { formatFromFile } from "@/converters/formats";
import type { ConverterAdapter, FormatInfo } from "@/converters/types";
import { makeItem, type QueueItem } from "./types";

/**
 * Pure in-memory queue. No persistence — files are held only in the current
 * tab and discarded on reload. Object URLs are revoked on remove/clear.
 */
export function useQueue() {
  const [items, setItems] = useState<QueueItem[]>([]);

  const pickAdapter = useCallback((input: FormatInfo | null): { adapter: ConverterAdapter | null; output: string | null } => {
    if (!input) return { adapter: null, output: null };
    const candidates = registry.outputsForInput(input);
    if (candidates.length === 0) return { adapter: null, output: null };
    // Default preference: PNG > JPEG > WebP > first available.
    const preference = ["png", "jpeg", "webp"];
    for (const pref of preference) {
      const hit = candidates.find((c) => c.output.id === pref);
      if (hit) return { adapter: hit.adapter, output: hit.output.id };
    }
    const first = candidates[0];
    return { adapter: first.adapter, output: first.output.id };
  }, []);

  const addFiles = useCallback(async (files: FileList | File[]) => {
    const arr = Array.from(files);
    const newItems: QueueItem[] = [];
    for (const file of arr) {
      const input = formatFromFile(file);
      const { adapter, output } = pickAdapter(input);
      let available = true;
      let note: string | undefined;
      if (adapter?.isAvailable) {
        try {
          available = await adapter.isAvailable();
        } catch {
          available = false;
        }
        if (!available) note = adapter.availabilityNote;
      }
      newItems.push(makeItem({ file, inputFormat: input, adapter, outputFormatId: output, adapterAvailable: available, adapterNote: note }));
    }
    setItems((curr) => [...curr, ...newItems]);
  }, [pickAdapter]);

  const removeItem = useCallback((id: string) => {
    setItems((curr) => {
      const item = curr.find((i) => i.id === id);
      item?.outputs?.forEach((o) => URL.revokeObjectURL(o.url));
      item?.abort?.abort();
      return curr.filter((i) => i.id !== id);
    });
  }, []);

  const clearAll = useCallback(() => {
    setItems((curr) => {
      curr.forEach((item) => {
        item.outputs?.forEach((o) => URL.revokeObjectURL(o.url));
        item.abort?.abort();
      });
      return [];
    });
  }, []);

  const updateItem = useCallback((id: string, patch: Partial<QueueItem>) => {
    setItems((curr) => curr.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  }, []);

  const setOutputFormat = useCallback((id: string, outputFormatId: string) => {
    setItems((curr) =>
      curr.map((i) => {
        if (i.id !== id || !i.inputFormat) return i;
        // Find an adapter that supports this output for this input.
        const candidates = registry.outputsForInput(i.inputFormat);
        const match = candidates.find((c) => c.output.id === outputFormatId);
        if (!match) return i;
        return {
          ...i,
          adapter: match.adapter,
          outputFormatId,
          status: i.adapterAvailable ? "ready" : "pending",
        };
      }),
    );
  }, []);

  const convertOne = useCallback(async (id: string) => {
    // Snapshot the current item.
    const current = (await new Promise<QueueItem | undefined>((res) => {
      setItems((curr) => {
        res(curr.find((i) => i.id === id));
        return curr;
      });
    }));
    if (!current || !current.adapter || !current.outputFormatId) return;
    if (!current.adapterAvailable) return;
    const abort = new AbortController();
    updateItem(id, { status: "running", progress: 0, progressMessage: "Starting…", error: undefined, abort });
    try {
      const result = await current.adapter.convert(current.file, {
        outputFormatId: current.outputFormatId,
        signal: abort.signal,
        onProgress: (p) => updateItem(id, { progress: p.ratio, progressMessage: p.message }),
        quality: 0.92,
        pdfScale: 2,
      });
      const outputs = result.files.map((f) => ({
        name: f.name,
        url: URL.createObjectURL(f.blob),
        size: f.blob.size,
        blob: f.blob,
      }));
      updateItem(id, { status: "done", progress: 1, progressMessage: undefined, outputs, abort: undefined });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      const status = abort.signal.aborted ? "cancelled" : "error";
      updateItem(id, { status, error: msg, abort: undefined });
    }
  }, [updateItem]);

  const convertAll = useCallback(async () => {
    // Snapshot ids of ready items.
    const ids: string[] = await new Promise((res) => {
      setItems((curr) => {
        res(curr.filter((i) => i.status === "ready" || i.status === "error").map((i) => i.id));
        return curr;
      });
    });
    // Convert serially to bound memory; pdf.js worker is one-at-a-time anyway.
    for (const id of ids) {
      await convertOne(id);
    }
  }, [convertOne]);

  const cancel = useCallback((id: string) => {
    setItems((curr) => {
      const item = curr.find((i) => i.id === id);
      item?.abort?.abort();
      return curr;
    });
  }, []);

  return { items, addFiles, removeItem, clearAll, setOutputFormat, convertOne, convertAll, cancel };
}
