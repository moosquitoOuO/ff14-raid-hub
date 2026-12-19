import * as React from "react";
import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import TeaP4Simulator from "./simulator";
import {
  DARK_THEME, LIGHT_THEME, ThemeContext, useThemeToggle, type ThemeKind,
} from "./grok-canvas";

function ThemeToggleButton() {
  const { theme, kind, toggle } = useThemeToggle();
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="切換深色 / 淺色主題"
      title="切換深色 / 淺色主題"
      style={{
        padding: "5px 12px",
        borderRadius: theme.radius.full,
        border: "1px solid " + theme.border.default,
        background: theme.fill.secondary,
        color: theme.text.primary,
        fontSize: 13,
        fontWeight: 600,
        cursor: "pointer",
        fontFamily: theme.font.family,
        whiteSpace: "nowrap",
      }}
    >
      {kind === "dark" ? "☾ 深色主題（切換淺色）" : "☀ 淺色主題（切換深色）"}
    </button>
  );
}

function App() {
  const [kind, setKind] = useState<ThemeKind>(() => {
    try {
      const saved = window.localStorage.getItem("tea-p4-theme");
      return saved === "light" ? "light" : "dark";
    } catch {
      return "dark";
    }
  });
  const theme = kind === "dark" ? DARK_THEME : LIGHT_THEME;

  const toggle = () => {
    setKind((prev) => {
      const next: ThemeKind = prev === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem("tea-p4-theme", next);
      } catch {
        /* localStorage may be unavailable; ignore */
      }
      return next;
    });
  };

  useEffect(() => {
    document.documentElement.style.background = theme.bg.base;
    document.body.style.background = theme.bg.base;
    document.documentElement.style.colorScheme = kind;
  }, [theme, kind]);

  // Place the theme button into the header's right-hand group (next to the stats pill).
  useEffect(() => {
    const h1 = document.querySelector("h1");
    if (!h1) return;
    const header = h1.parentElement ? h1.parentElement.parentElement : null;
    if (!header) return;
    const stats = header.lastElementChild as HTMLElement | null;
    if (!stats) return;
    let group = document.getElementById("theme-toggle-group") as HTMLElement | null;
    if (!group) {
      group = document.createElement("div");
      group.id = "theme-toggle-group";
      group.style.display = "flex";
      group.style.flexWrap = "wrap";
      group.style.alignItems = "center";
      group.style.gap = "8px";
      header.insertBefore(group, stats);
      group.appendChild(stats);
      const slot = document.createElement("div");
      slot.id = "theme-toggle-slot";
      group.appendChild(slot);
      createRoot(slot).render(
        <ThemeContext.Provider value={{ theme, kind, toggle }}>
          <ThemeToggleButton />
        </ThemeContext.Provider>
      );
    } else {
      const slot = document.getElementById("theme-toggle-slot");
      if (slot) {
        // Re-render with the current theme via a custom event.
        slot.dispatchEvent(new CustomEvent("theme-changed"));
      }
    }
  });

  return (
    <ThemeContext.Provider value={{ theme, kind, toggle }}>
      <TeaP4Simulator />
      <ThemeButtonHost />
    </ThemeContext.Provider>
  );
}

// Hosts the theme button in the header slot using a portal-free approach:
// it renders the button into the slot element once the simulator has mounted.
function ThemeButtonHost() {
  const value = useThemeToggle();
  const rootRef = React.useRef<ReturnType<typeof createRoot> | null>(null);
  useEffect(() => {
    const slot = document.getElementById("theme-toggle-slot");
    if (!slot) return;
    if (!rootRef.current) rootRef.current = createRoot(slot);
    rootRef.current.render(
      <ThemeContext.Provider value={value}>
        <ThemeToggleButton />
      </ThemeContext.Provider>
    );
  });
  return null;
}

const mount = document.getElementById("root");
if (mount) createRoot(mount).render(<App />);
