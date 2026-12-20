import { useEffect, useLayoutEffect, useState } from "react";
import { siteConfig } from "../data/siteConfig";

export type ThemeKind = "dark" | "light";

export const THEME_STORAGE_KEY = "ff14-raid-portal-theme";

export function isThemeKind(value: string | null | undefined): value is ThemeKind {
  return value === "light" || value === "dark";
}

export function readStoredTheme(): ThemeKind {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (isThemeKind(saved)) return saved;
  } catch {
    /* localStorage may be unavailable */
  }
  return siteConfig.defaultTheme;
}

export function persistTheme(theme: ThemeKind) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* ignore */
  }
}

export function withThemeQuery(src: string, theme: ThemeKind): string {
  const hashIndex = src.indexOf("#");
  const hash = hashIndex >= 0 ? src.slice(hashIndex) : "";
  const withoutHash = hashIndex >= 0 ? src.slice(0, hashIndex) : src;
  const [path, query = ""] = withoutHash.split("?");
  const params = new URLSearchParams(query);
  params.set("theme", theme);
  const nextQuery = params.toString();
  return `${path}${nextQuery ? `?${nextQuery}` : ""}${hash}`;
}

export function useTheme() {
  const [theme, setTheme] = useState<ThemeKind>(() =>
    typeof window === "undefined" ? siteConfig.defaultTheme : readStoredTheme(),
  );

  useLayoutEffect(() => {
    persistTheme(theme);
  }, [theme]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY && isThemeKind(event.newValue)) {
        setTheme(event.newValue);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  return { theme, toggleTheme };
}
