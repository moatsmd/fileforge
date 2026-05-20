/**
 * FileForge mark — a stylised "F" with an anvil base. Inline SVG so it
 * inherits currentColor for both themes. Works at 20px and 200px.
 */
export function Logo({ size = 24, withWordmark = true }: { size?: number; withWordmark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2" aria-label="FileForge">
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        role="img"
        aria-hidden="true"
        fill="none"
      >
        <rect x="0.75" y="0.75" width="30.5" height="30.5" rx="6" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="M9 8 L23 8 L23 12 L13 12 L13 15 L21 15 L21 19 L13 19 L13 24 L9 24 Z"
          fill="currentColor"
        />
        <rect x="9" y="25.5" width="14" height="1.5" fill="currentColor" opacity="0.55" />
      </svg>
      {withWordmark && (
        <span className="font-semibold tracking-tight text-[15px]">
          File<span className="text-primary">Forge</span>
        </span>
      )}
    </span>
  );
}
