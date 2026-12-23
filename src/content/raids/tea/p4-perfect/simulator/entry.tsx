import { useEffect, useLayoutEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import TeaP4Simulator from "./simulator";
import { DARK_THEME, LIGHT_THEME, ThemeContext, type ThemeKind } from "./grok-canvas";

const PORTAL_THEME = "ff14-raid-portal-theme";
const STANDALONE_THEME = "tea-p4-theme";

function isTheme(value: string | null): value is ThemeKind {
  return value === "light" || value === "dark";
}

// A same-origin portal may change theme while this iframe document is loading.
function parentTheme(): ThemeKind | null {
  try {
    if (window.parent !== window) {
      const value = window.parent.document.documentElement.dataset.theme;
      if (isTheme(value ?? null)) return value as ThemeKind;
    }
  } catch {
    // Cross-origin embedding cannot read the parent; use the explicit query.
  }
  return null;
}

function initialTheme(): ThemeKind {
  const embedded = parentTheme();
  if (embedded) return embedded;
  const query = new URLSearchParams(location.search).get("theme");
  if (isTheme(query)) return query;
  try {
    const portal = localStorage.getItem(PORTAL_THEME);
    if (isTheme(portal)) return portal;
    const standalone = localStorage.getItem(STANDALONE_THEME);
    if (isTheme(standalone)) return standalone;
  } catch {
    // The embedded page can run with local storage disabled.
  }
  return "dark";
}

function App() {
  const [kind, setKind] = useState<ThemeKind>(initialTheme);
  const theme = kind === "dark" ? DARK_THEME : LIGHT_THEME;
  useEffect(() => {
    document.documentElement.dataset.theme = kind;
    document.documentElement.style.background = theme.bg.base;
    document.body.style.background = theme.bg.base;
    document.documentElement.style.colorScheme = kind;
  }, [kind, theme]);

  useLayoutEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === PORTAL_THEME && isTheme(event.newValue)) setKind(event.newValue);
    }
    window.addEventListener("storage", sync);
    // Recheck after subscribing in case the parent changed after initialization.
    const embedded = parentTheme();
    if (embedded) setKind(embedded);
    return () => window.removeEventListener("storage", sync);
  }, []);

  function toggle() {
    const next = kind === "dark" ? "light" : "dark";
    setKind(next);
    try {
      localStorage.setItem(PORTAL_THEME, next);
      localStorage.setItem(STANDALONE_THEME, next);
    } catch {
      // Local theme still updates without storage.
    }
  }

  return (
    <ThemeContext.Provider value={{ theme, kind, toggle }}>
      <TeaP4Simulator />
    </ThemeContext.Provider>
  );
}

const mount = document.getElementById("root");
if (mount) createRoot(mount).render(<App />);
