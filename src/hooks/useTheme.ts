import { useCallback, useEffect, useState } from "react";

/**
 * Theme management without any storage. Defaults to system preference and
 * lives in-memory only (no localStorage / cookies). Sets `data-theme` on
 * <html> so CSS variables flip atomically.
 */
export type Theme = "light" | "dark";

export function useTheme(): { theme: Theme; toggle: () => void; set: (t: Theme) => void } {
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window === "undefined") return "dark";
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    // Tailwind also has darkMode: 'class' — keep them in sync.
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const toggle = useCallback(() => setTheme((t) => (t === "dark" ? "light" : "dark")), []);
  return { theme, toggle, set: setTheme };
}
