/**
 * Obsidian SOC palette.
 *
 * This module is the only place in `src/` permitted to contain hex color literals.
 * Components consume the named exports or the CSS custom properties derived here.
 */

export const BG_CANVAS = "#0B0E14";
export const BG_SURFACE = "#11151F";
export const BG_ELEVATED = "#1A2030";
export const BORDER_SUBTLE = "#232A3B";
export const BORDER_STRONG = "#39425A";
export const TEXT_PRIMARY = "#E6EAF2";
export const TEXT_SECONDARY = "#A7B0C0";
export const TEXT_MUTED = "#8A93A6";
export const ACCENT_PRIMARY = "#4C8DFF";
export const STATUS_PASS = "#3FB950";
export const STATUS_WARN = "#D29922";
export const STATUS_BLOCK = "#F85149";
export const STATUS_INFO = "#39C5CF";

export const THEME_TOKENS = {
  BG_CANVAS,
  BG_SURFACE,
  BG_ELEVATED,
  BORDER_SUBTLE,
  BORDER_STRONG,
  TEXT_PRIMARY,
  TEXT_SECONDARY,
  TEXT_MUTED,
  ACCENT_PRIMARY,
  STATUS_PASS,
  STATUS_WARN,
  STATUS_BLOCK,
  STATUS_INFO,
} as const;

export type ThemeTokenName = keyof typeof THEME_TOKENS;

/**
 * CSS custom property map injected on <html> so Tailwind theme utilities and
 * component styles inherit the exact palette above.
 */
export const CSS_VARIABLES = {
  "--bg-canvas": BG_CANVAS,
  "--bg-surface": BG_SURFACE,
  "--bg-elevated": BG_ELEVATED,
  "--border-subtle": BORDER_SUBTLE,
  "--border-strong": BORDER_STRONG,
  "--text-primary": TEXT_PRIMARY,
  "--text-secondary": TEXT_SECONDARY,
  "--text-muted": TEXT_MUTED,
  "--accent-primary": ACCENT_PRIMARY,
  "--status-pass": STATUS_PASS,
  "--status-warn": STATUS_WARN,
  "--status-block": STATUS_BLOCK,
  "--status-info": STATUS_INFO,
} as const;
