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

export function readThemeQuery(search = "", hash = ""): ThemeKind | null {
  const fromSearch = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search).get("theme");
  if (isThemeKind(fromSearch)) return fromSearch;
  const queryIndex = hash.indexOf("?");
  if (queryIndex >= 0) {
    const fromHash = new URLSearchParams(hash.slice(queryIndex + 1)).get("theme");
    if (isThemeKind(fromHash)) return fromHash;
  }
  return null;
}

export function readPreferredTheme(): ThemeKind {
  if (typeof window === "undefined") return siteConfig.defaultTheme;
  return readThemeQuery(window.location.search, window.location.hash) ?? readStoredTheme();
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
    typeof window === "undefined" ? siteConfig.defaultTheme : readPreferredTheme(),
  );

  useLayoutEffect(() => {
    persistTheme(theme);
  }, [theme]);

  useEffect(() => {
    const syncFromUrl = () => {
      const queryTheme = readThemeQuery(window.location.search, window.location.hash);
      if (queryTheme) setTheme(queryTheme);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY && isThemeKind(event.newValue)) {
        setTheme(event.newValue);
      }
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("hashchange", syncFromUrl);
    window.addEventListener("popstate", syncFromUrl);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("hashchange", syncFromUrl);
      window.removeEventListener("popstate", syncFromUrl);
    };
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  return { theme, toggleTheme };
}
