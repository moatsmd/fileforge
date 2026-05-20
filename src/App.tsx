import { useMemo } from "react";
import { useTheme } from "./hooks/useTheme";
import { useQueue } from "./queue/useQueue";
import { registry } from "./converters";
import { Logo } from "./components/Logo";
import { DropZone } from "./components/DropZone";
import { QueueRow } from "./components/QueueRow";

export function App() {
  const { theme, toggle } = useTheme();
  const queue = useQueue();

  const adapters = useMemo(() => registry.all(), []);
  const readyCount = queue.items.filter((i) => i.status === "ready" || i.status === "error").length;
  const runningCount = queue.items.filter((i) => i.status === "running").length;

  return (
    <div className="min-h-dvh flex flex-col">
      <header className="border-b border-divider bg-[color-mix(in_oklab,var(--color-surface)_70%,transparent)] backdrop-blur sticky top-0 z-10">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 h-14 flex items-center justify-between">
          <Logo />
          <div className="flex items-center gap-3">
            <span className="label-mono hidden sm:inline">v0.1 · local-only</span>
            <button
              onClick={toggle}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              className="h-8 w-8 rounded-sm border border-border bg-surface-2 hover:bg-surface-offset flex items-center justify-center text-text-muted hover:text-text"
              data-testid="theme-toggle"
            >
              {theme === "dark" ? (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" strokeLinecap="round" />
                </svg>
              ) : (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              )}
            </button>
            <a
              href="#adapters"
              className="hidden md:inline-block text-sm text-text-muted hover:text-text"
            >
              Adapters
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-5xl px-4 sm:px-6 pt-10 sm:pt-14 pb-8">
          <div className="flex items-start justify-between gap-6 flex-wrap">
            <div className="max-w-2xl">
              <p className="label-mono mb-3">file conversion / local-first</p>
              <h1 className="text-xl sm:text-[1.875rem] font-semibold tracking-tight leading-[1.15]">
                Convert files without leaving your browser.
              </h1>
              <p className="mt-3 text-text-muted max-w-prose">
                FileForge is a static, modular converter. Files are processed in this tab using browser
                APIs and portable libraries — never uploaded to a server, never written to storage.
              </p>
            </div>
            <PrivacyBadge />
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-4 sm:px-6 pb-6">
          <DropZone onFiles={queue.addFiles} />
        </section>

        {queue.items.length > 0 && (
          <section className="mx-auto max-w-5xl px-4 sm:px-6 pb-10">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-text-muted">
                Queue · <span className="font-mono normal-case text-text">{queue.items.length}</span>
              </h2>
              <div className="flex gap-2">
                <button
                  onClick={queue.convertAll}
                  disabled={readyCount === 0 || runningCount > 0}
                  className="h-9 px-4 rounded-sm bg-primary text-text-inverse text-sm font-medium hover:bg-primary-hover disabled:opacity-40 disabled:cursor-not-allowed"
                  data-testid="convert-all"
                >
                  Convert {readyCount > 0 ? `(${readyCount})` : "all"}
                </button>
                <button
                  onClick={queue.clearAll}
                  className="h-9 px-4 rounded-sm border border-border text-sm hover:bg-surface-offset"
                  data-testid="clear-all"
                >
                  Clear
                </button>
              </div>
            </div>
            <ul className="space-y-2" data-testid="queue-list">
              {queue.items.map((item) => (
                <QueueRow
                  key={item.id}
                  item={item}
                  onChangeOutput={queue.setOutputFormat}
                  onRemove={queue.removeItem}
                  onConvert={queue.convertOne}
                  onCancel={queue.cancel}
                />
              ))}
            </ul>
          </section>
        )}

        <section id="adapters" className="mx-auto max-w-5xl px-4 sm:px-6 py-10 border-t border-divider">
          <div className="flex items-baseline justify-between mb-5 flex-wrap gap-2">
            <h2 className="text-lg font-semibold tracking-tight">Adapters</h2>
            <span className="label-mono">{adapters.length} registered</span>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {adapters.map((a) => (
              <article key={a.id} className="rounded-md border border-border bg-surface p-4">
                <div className="flex items-start justify-between gap-3 mb-2">
                  <h3 className="font-medium text-sm leading-snug min-w-0">{a.name}</h3>
                  <code className="label-mono whitespace-nowrap shrink-0 mt-0.5">{a.id}</code>
                </div>
                <p className="text-sm text-text-muted leading-relaxed mb-3">{a.description}</p>
                <div className="space-y-1">
                  <div className="text-xs font-mono text-text-muted">
                    in <span className="text-text">{a.inputs.map((f) => f.label).join(" · ")}</span>
                  </div>
                  <div className="text-xs font-mono text-text-muted">
                    out <span className="text-text">{a.outputs.map((f) => f.label).join(" · ")}</span>
                  </div>
                </div>
                {a.availabilityNote && (
                  <p className="mt-3 pt-3 border-t border-divider text-xs text-warning font-mono leading-relaxed">
                    {a.availabilityNote}
                  </p>
                )}
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-divider mt-auto">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 py-6 flex flex-wrap items-center justify-between gap-3 text-xs text-text-muted font-mono">
          <div>FileForge — static client-side conversion. No backend, no uploads, no storage.</div>
          <div>Built for CloudFront/S3 deployment.</div>
        </div>
      </footer>
    </div>
  );
}

function PrivacyBadge() {
  return (
    <div className="rounded-md border border-border bg-surface px-4 py-3 max-w-xs">
      <div className="flex items-center gap-2 mb-1">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-primary" aria-hidden="true">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
        <span className="label-mono">Local-only processing</span>
      </div>
      <p className="text-xs text-text-muted leading-relaxed">
        Your files stay in this tab. Nothing is uploaded; nothing is saved to disk by this app.
      </p>
    </div>
  );
}
