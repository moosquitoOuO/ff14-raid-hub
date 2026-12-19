import { useEffect, useState } from "react";
import { siteConfig } from "../data/siteConfig";

export type ThemeKind = "dark" | "light";

const STORAGE_KEY = "ff14-raid-portal-theme";

function readStoredTheme(): ThemeKind {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    /* localStorage may be unavailable */
  }
  return siteConfig.defaultTheme;
}

export function useTheme() {
  const [theme, setTheme] = useState<ThemeKind>(() =>
    typeof window === "undefined" ? siteConfig.defaultTheme : readStoredTheme(),
  );

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  return { theme, toggleTheme };
}
