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

const FONT_FAMILY =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", "Helvetica Neue", Arial, sans-serif';
const FONT_MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace';

const RADIUS = { sm: 4, md: 8, lg: 12, xl: 16, full: 9999 } as const;

export const DARK_THEME: GrokTheme = {
  kind: "dark",
  bg: { base: "#0d0c12", subtle: "#16141f", elevated: "#1d1a2a" },
  text: {
    primary: "#f2f0f7",
    secondary: "rgba(242, 240, 247, 0.66)",
    tertiary: "rgba(242, 240, 247, 0.44)",
    onColor: "#ffffff",
    onPrimary: "#14121c",
    accent: "#e2b94f",
    success: "#4ade80",
    warning: "#fbbf24",
    danger: "#f87171",
    accentDeep: "#f0d58a",
    successDeep: "#86efac",
    warningDeep: "#fcd34d",
    dangerDeep: "#fca5a5",
  },
  fill: {
    primary: "#e2b94f",
    primaryHover: "#edc968",
    secondary: "rgba(242, 240, 247, 0.08)",
    secondaryHover: "rgba(242, 240, 247, 0.14)",
    hover: "rgba(242, 240, 247, 0.06)",
    pressed: "rgba(242, 240, 247, 0.10)",
    accent: "#e2b94f",
    controlChecked: "#e2b94f",
    accentSubtle: "rgba(226, 185, 79, 0.16)",
    successSubtle: "rgba(74, 222, 128, 0.16)",
    warningSubtle: "rgba(251, 191, 36, 0.16)",
    dangerSubtle: "rgba(248, 113, 113, 0.16)",
  },
  border: {
    subtle: "rgba(242, 240, 247, 0.08)",
    weak: "rgba(242, 240, 247, 0.12)",
    default: "rgba(242, 240, 247, 0.18)",
    strong: "rgba(242, 240, 247, 0.32)",
    focus: "rgba(226, 185, 79, 0.6)",
  },
  font: { family: FONT_FAMILY, mono: FONT_MONO },
  radius: RADIUS,
  dataviz: { categorical: ["#60a5fa", "#e2b94f", "#22d3ee"], other: "#9ca3af", negative: "#ef4444" },
};

export const LIGHT_THEME: GrokTheme = {
  kind: "light",
  bg: { base: "#f7f6f3", subtle: "#efede8", elevated: "#ffffff" },
  text: {
    primary: "#1b1924",
    secondary: "rgba(27, 25, 36, 0.62)",
    tertiary: "rgba(27, 25, 36, 0.42)",
    onColor: "#ffffff",
    onPrimary: "#ffffff",
    accent: "#9a7414",
    success: "#15803d",
    warning: "#b45309",
    danger: "#dc2626",
    accentDeep: "#6f5310",
    successDeep: "#166534",
    warningDeep: "#92400e",
    dangerDeep: "#991b1b",
  },
  fill: {
    primary: "#1b1924",
    primaryHover: "#2d2a3a",
    secondary: "rgba(27, 25, 36, 0.07)",
    secondaryHover: "rgba(27, 25, 36, 0.12)",
    hover: "rgba(27, 25, 36, 0.05)",
    pressed: "rgba(27, 25, 36, 0.08)",
    accent: "#b8902a",
    controlChecked: "#1b1924",
    accentSubtle: "rgba(184, 144, 42, 0.14)",
    successSubtle: "rgba(21, 128, 61, 0.10)",
    warningSubtle: "rgba(180, 83, 9, 0.10)",
    dangerSubtle: "rgba(220, 38, 38, 0.10)",
  },
  border: {
    subtle: "rgba(27, 25, 36, 0.07)",
    weak: "rgba(27, 25, 36, 0.10)",
    default: "rgba(27, 25, 36, 0.16)",
    strong: "rgba(27, 25, 36, 0.30)",
    focus: "rgba(27, 25, 36, 0.45)",
  },
  font: { family: FONT_FAMILY, mono: FONT_MONO },
  radius: RADIUS,
  dataviz: { categorical: ["#2563eb", "#c99a1e", "#0891b2"], other: "#6b7280", negative: "#dc2626" },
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
