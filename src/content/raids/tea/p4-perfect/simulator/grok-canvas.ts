// Local shim replacing "grok/canvas" for the standalone offline HTML build.
import * as React from "react";
import {
  useState, useEffect, useRef, useCallback, useMemo, useReducer,
  useLayoutEffect, useContext, createContext, Fragment,
} from "react";
import type {
  CSSProperties, ReactNode, SyntheticEvent, ChangeEvent, MouseEvent,
  PointerEvent, KeyboardEvent, FocusEvent, FormEvent, RefObject,
} from "react";

export {
  useState, useEffect, useRef, useCallback, useMemo, useReducer,
  useLayoutEffect, useContext, createContext, Fragment,
};
export type {
  CSSProperties, ReactNode, SyntheticEvent, ChangeEvent, MouseEvent,
  PointerEvent, KeyboardEvent, FocusEvent, FormEvent, RefObject,
};

export type ThemeKind = "light" | "dark";

export interface GrokTheme {
  kind: ThemeKind;
  bg: { base: string; subtle: string; elevated: string };
  text: {
    primary: string; secondary: string; tertiary: string; onColor: string; onPrimary: string;
    accent: string; success: string; warning: string; danger: string;
    accentDeep: string; successDeep: string; warningDeep: string; dangerDeep: string;
  };
  fill: {
    primary: string; primaryHover: string; secondary: string; secondaryHover: string;
    hover: string; pressed: string; accent: string; controlChecked: string;
    accentSubtle: string; successSubtle: string; warningSubtle: string; dangerSubtle: string;
  };
  border: { subtle: string; weak: string; default: string; strong: string; focus: string };
  font: { family: string; mono: string };
  radius: { sm: number; md: number; lg: number; xl: number; full: number };
  dataviz: { categorical: string[]; other: string; negative: string };
}

// Match the token values used by the previous published standalone.
const FONT_FAMILY = '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", "WenQuanYi Micro Hei", sans-serif';
const FONT_MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace';
const RADIUS = { sm: 8, md: 12, lg: 16, xl: 20, full: 999 } as const;

export const DARK_THEME: GrokTheme = {
  "kind": "dark",
  "bg": {
    "base": "#0f1218",
    "subtle": "#171c26",
    "elevated": "#1c2330"
  },
  "text": {
    "primary": "#f3ead6",
    "secondary": "#b7ad97",
    "tertiary": "#8d8473",
    "onColor": "#ffffff",
    "onPrimary": "#1b1408",
    "accent": "#e6c278",
    "success": "#7dcea0",
    "warning": "#e6c278",
    "danger": "#e07a6a",
    "accentDeep": "#e6c278",
    "successDeep": "#7dcea0",
    "warningDeep": "#e6c278",
    "dangerDeep": "#e07a6a"
  },
  "fill": {
    "primary": "linear-gradient(180deg, #e6c278, #d4a853)",
    "primaryHover": "#e6c278",
    "secondary": "#222a3a",
    "secondaryHover": "rgba(212, 168, 83, 0.16)",
    "hover": "rgba(212, 168, 83, 0.10)",
    "pressed": "rgba(212, 168, 83, 0.18)",
    "accent": "#d4a853",
    "controlChecked": "#d4a853",
    "accentSubtle": "rgba(212, 168, 83, 0.16)",
    "successSubtle": "rgba(125, 206, 160, 0.14)",
    "warningSubtle": "rgba(212, 168, 83, 0.12)",
    "dangerSubtle": "rgba(224, 122, 106, 0.14)"
  },
  "border": {
    "subtle": "rgba(212, 168, 83, 0.12)",
    "weak": "rgba(212, 168, 83, 0.22)",
    "default": "rgba(212, 168, 83, 0.22)",
    "strong": "rgba(230, 194, 120, 0.45)",
    "focus": "#e6c278"
  },
  "font": {
    "family": FONT_FAMILY,
    "mono": FONT_MONO
  },
  "radius": RADIUS,
  "dataviz": {
    "categorical": [
      "#60a5fa",
      "#d4a853",
      "#22d3ee"
    ],
    "other": "#9ca3af",
    "negative": "#ef4444"
  }
};

export const LIGHT_THEME: GrokTheme = {
  "kind": "light",
  "bg": {
    "base": "#f6f0e4",
    "subtle": "#efe4cf",
    "elevated": "#fffdf8"
  },
  "text": {
    "primary": "#241c12",
    "secondary": "#5d5344",
    "tertiary": "#7a6f5e",
    "onColor": "#ffffff",
    "onPrimary": "#1b1408",
    "accent": "#7a5a1c",
    "success": "#1f7a4d",
    "warning": "#8a5a00",
    "danger": "#b42318",
    "accentDeep": "#7a5a1c",
    "successDeep": "#1f7a4d",
    "warningDeep": "#8a5a00",
    "dangerDeep": "#b42318"
  },
  "fill": {
    "primary": "linear-gradient(180deg, #b8892f, #9a7428)",
    "primaryHover": "#b8892f",
    "secondary": "#efe4cf",
    "secondaryHover": "rgba(212, 168, 83, 0.16)",
    "hover": "rgba(184, 137, 47, 0.10)",
    "pressed": "rgba(184, 137, 47, 0.18)",
    "accent": "#9a7428",
    "controlChecked": "#9a7428",
    "accentSubtle": "rgba(212, 168, 83, 0.16)",
    "successSubtle": "rgba(31, 122, 77, 0.12)",
    "warningSubtle": "rgba(184, 137, 47, 0.12)",
    "dangerSubtle": "rgba(180, 35, 24, 0.10)"
  },
  "border": {
    "subtle": "rgba(122, 90, 28, 0.10)",
    "weak": "rgba(122, 90, 28, 0.18)",
    "default": "rgba(122, 90, 28, 0.18)",
    "strong": "rgba(154, 116, 40, 0.4)",
    "focus": "#9a7428"
  },
  "font": {
    "family": FONT_FAMILY,
    "mono": FONT_MONO
  },
  "radius": RADIUS,
  "dataviz": {
    "categorical": [
      "#2563eb",
      "#9a7428",
      "#0891b2"
    ],
    "other": "#6b7280",
    "negative": "#dc2626"
  }
};

export interface ThemeContextValue {
  theme: GrokTheme;
  kind: ThemeKind;
  toggle: () => void;
}

export const ThemeContext = createContext<ThemeContextValue>({
  theme: DARK_THEME,
  kind: "dark",
  toggle: () => undefined,
});

export function useGrokTheme(): GrokTheme {
  return useContext(ThemeContext).theme;
}

export function useThemeToggle(): ThemeContextValue {
  return useContext(ThemeContext);
}

void React;
