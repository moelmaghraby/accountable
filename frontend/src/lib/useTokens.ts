/** Reads color tokens from tokens.css at runtime, so Recharts uses the same single source. */

import { useMemo } from "react";

const NAMES = [
  "ink",
  "ink-muted",
  "line",
  "page",
  "panel",
  "sea-green",
  "sea-green-mark",
  "sea-mist",
  "midnight",
  "mist-14",
] as const;

export type TokenName = (typeof NAMES)[number];

export function readTokens(): Record<TokenName, string> {
  const style = getComputedStyle(document.documentElement);
  return Object.fromEntries(
    NAMES.map((name) => [name, style.getPropertyValue(`--${name}`).trim() || `var(--${name})`]),
  ) as Record<TokenName, string>;
}

export function useTokens(): Record<TokenName, string> {
  return useMemo(() => readTokens(), []);
}
