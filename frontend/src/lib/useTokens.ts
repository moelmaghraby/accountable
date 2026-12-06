/** Reads color tokens from tokens.css at runtime, so Recharts uses the same single source. */

import { useState } from "react";
import { useMode } from "./mode";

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
  "white",
] as const;

export type TokenName = (typeof NAMES)[number];

export function readTokens(): Record<TokenName, string> {
  const style = getComputedStyle(document.documentElement);
  return Object.fromEntries(
    NAMES.map((name) => [name, style.getPropertyValue(`--${name}`).trim() || `var(--${name})`]),
  ) as Record<TokenName, string>;
}

/** The tokens of the current mode, read again when the mode changes so charts redraw. */
export function useTokens(): Record<TokenName, string> {
  const mode = useMode();
  const [read, setRead] = useState(() => ({ mode, tokens: readTokens() }));
  if (read.mode === mode) return read.tokens;
  const next = { mode, tokens: readTokens() };
  setRead(next);
  return next.tokens;
}
