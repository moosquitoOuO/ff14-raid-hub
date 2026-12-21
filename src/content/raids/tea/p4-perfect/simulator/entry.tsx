import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import TeaP4Simulator from "./simulator";
import { DARK_THEME, LIGHT_THEME, ThemeContext, type ThemeKind } from "./grok-canvas";

const PORTAL_THEME = "ff14-raid-portal-theme";
const STANDALONE_THEME = "tea-p4-theme";

function isTheme(value: string | null): value is ThemeKind {
  return value === "light" || value === "dark";
}

function initialTheme(): ThemeKind {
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

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === PORTAL_THEME && isTheme(event.newValue)) setKind(event.newValue);
    }
    window.addEventListener("storage", sync);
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
