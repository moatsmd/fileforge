import { useCallback, useRef, useState, type KeyboardEvent } from "react";

interface Props {
  onFiles: (files: FileList | File[]) => void;
  accept?: string;
}

export function DropZone({ onFiles, accept }: Props) {
  const [hover, setHover] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setHover(false);
      const items = e.dataTransfer?.files;
      if (items && items.length > 0) onFiles(items);
    },
    [onFiles],
  );

  const onKey = useCallback((e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      inputRef.current?.click();
    }
  }, []);

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Drop files here or press Enter to choose"
      onClick={() => inputRef.current?.click()}
      onKeyDown={onKey}
      onDragOver={(e) => {
        e.preventDefault();
        setHover(true);
      }}
      onDragLeave={() => setHover(false)}
      onDrop={onDrop}
      className={[
        "relative grid-pattern rounded-md transition border-2 border-dashed",
        "bg-[color-mix(in_oklab,var(--color-surface)_70%,transparent)]",
        "px-6 py-12 sm:py-16 text-center cursor-pointer",
        "hover:bg-[color-mix(in_oklab,var(--color-surface)_90%,transparent)]",
        hover
          ? "border-primary bg-[color-mix(in_oklab,var(--color-primary)_8%,var(--color-surface))]"
          : "border-border",
      ].join(" ")}
      data-testid="dropzone"
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={accept}
        className="sr-only"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) onFiles(e.target.files);
          e.target.value = "";
        }}
        data-testid="file-input"
      />
      <div className="space-y-3 pointer-events-none">
        <div className="mx-auto h-12 w-12 rounded-md border border-border bg-surface-2 flex items-center justify-center text-text-muted">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 3v12" />
            <path d="m6 9 6-6 6 6" />
            <path d="M5 21h14" />
          </svg>
        </div>
        <div>
          <div className="text-base font-medium">Drop files here</div>
          <div className="text-sm text-text-muted mt-1">
            or <span className="text-primary underline underline-offset-2">browse from your device</span>
          </div>
        </div>
        <div className="label-mono pt-1">PDF · PNG · JPEG · WebP · HEIC</div>
      </div>
    </div>
  );
}
