import { registry } from "@/converters";
import type { QueueItem } from "@/queue/types";
import { formatBytes } from "@/lib/format";

interface Props {
  item: QueueItem;
  onChangeOutput: (id: string, format: string) => void;
  onRemove: (id: string) => void;
  onConvert: (id: string) => void;
  onCancel: (id: string) => void;
}

const STATUS_LABEL: Record<QueueItem["status"], string> = {
  pending: "Unsupported",
  ready: "Ready",
  running: "Converting",
  done: "Done",
  error: "Failed",
  cancelled: "Cancelled",
};

const STATUS_COLOR: Record<QueueItem["status"], string> = {
  pending: "text-text-muted",
  ready: "text-text",
  running: "text-primary",
  done: "text-success",
  error: "text-error",
  cancelled: "text-warning",
};

export function QueueRow({ item, onChangeOutput, onRemove, onConvert, onCancel }: Props) {
  const inputFmt = item.inputFormat;
  const candidates = inputFmt ? registry.outputsForInput(inputFmt) : [];
  const outputOptions = Array.from(new Set(candidates.map((c) => c.output.id))).map(
    (id) => candidates.find((c) => c.output.id === id)!.output,
  );

  return (
    <li
      className="rounded-md border border-border bg-surface px-4 py-3 sm:px-5 sm:py-4"
      data-testid={`queue-row-${item.id}`}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <span className="label-mono shrink-0 px-1.5 py-0.5 rounded-sm border border-border bg-surface-2">
              {inputFmt?.label ?? "?"}
            </span>
            <div className="truncate font-medium text-sm" title={item.file.name}>
              {item.file.name}
            </div>
          </div>
          <div className="mt-1 text-xs text-text-muted font-mono">
            {formatBytes(item.size)}
            {item.outputs && item.outputs.length > 0 && (
              <> · {item.outputs.length} output{item.outputs.length > 1 ? "s" : ""}, {formatBytes(item.outputs.reduce((s, o) => s + o.size, 0))}</>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {inputFmt && outputOptions.length > 0 ? (
            <>
              <span className="label-mono">→</span>
              <label className="sr-only" htmlFor={`fmt-${item.id}`}>Output format</label>
              <select
                id={`fmt-${item.id}`}
                value={item.outputFormatId ?? ""}
                onChange={(e) => onChangeOutput(item.id, e.target.value)}
                disabled={item.status === "running"}
                data-testid={`output-select-${item.id}`}
                className="h-8 rounded-sm border border-border bg-surface-2 px-2 text-sm font-mono focus:border-primary"
              >
                {outputOptions.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </>
          ) : (
            <span className="label-mono text-warning">No converter for this type</span>
          )}

          <span className={`label-mono ${STATUS_COLOR[item.status]}`} aria-live="polite">
            {STATUS_LABEL[item.status]}
          </span>

          {item.status === "ready" && item.adapterAvailable && (
            <button
              onClick={() => onConvert(item.id)}
              className="h-8 px-3 rounded-sm bg-primary text-text-inverse text-sm font-medium hover:bg-primary-hover"
              data-testid={`convert-${item.id}`}
            >
              Convert
            </button>
          )}
          {item.status === "running" && (
            <button
              onClick={() => onCancel(item.id)}
              className="h-8 px-3 rounded-sm border border-border text-sm hover:bg-surface-offset"
            >
              Cancel
            </button>
          )}
          {(item.status === "done" || item.status === "error" || item.status === "cancelled") && item.adapter && item.adapterAvailable && (
            <button
              onClick={() => onConvert(item.id)}
              className="h-8 px-3 rounded-sm border border-border text-sm hover:bg-surface-offset"
            >
              {item.status === "done" ? "Re-run" : "Retry"}
            </button>
          )}
          <button
            onClick={() => onRemove(item.id)}
            aria-label={`Remove ${item.file.name}`}
            className="h-8 w-8 rounded-sm border border-transparent text-text-muted hover:text-text hover:border-border flex items-center justify-center"
            data-testid={`remove-${item.id}`}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M18 6 6 18" /><path d="m6 6 12 12" />
            </svg>
          </button>
        </div>
      </div>

      {item.status === "running" && (
        <div className="mt-3 space-y-1">
          <div className="h-1 rounded-full bg-surface-offset overflow-hidden">
            <div
              className="h-full bg-primary transition-[width] duration-200"
              style={{ width: `${Math.round(item.progress * 100)}%` }}
            />
          </div>
          {item.progressMessage && (
            <div className="text-xs text-text-muted font-mono">{item.progressMessage}</div>
          )}
        </div>
      )}

      {item.status === "error" && item.error && (
        <div className="mt-2 text-xs text-error font-mono">{item.error}</div>
      )}

      {!item.adapterAvailable && item.adapterNote && (
        <div className="mt-2 text-xs text-warning font-mono leading-relaxed">
          ⓘ {item.adapterNote}
        </div>
      )}

      {item.status === "done" && item.outputs && item.outputs.length > 0 && (
        <ul className="mt-3 space-y-1.5" data-testid={`outputs-${item.id}`}>
          {item.outputs.map((o) => (
            <li key={o.url} className="flex items-center justify-between gap-3 rounded-sm bg-surface-2 border border-border px-3 py-1.5">
              <div className="min-w-0 text-sm font-mono truncate" title={o.name}>{o.name}</div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-xs text-text-muted font-mono">{formatBytes(o.size)}</span>
                <a
                  href={o.url}
                  download={o.name}
                  className="text-sm text-primary font-medium hover:underline"
                  data-testid={`download-${o.name}`}
                >
                  Download
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
