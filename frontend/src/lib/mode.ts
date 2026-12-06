/**
 * Light and dark mode (MODE-1, MODE-2). The mode lives on <html> as data-mode, where
 * tokens.css picks it up, and is kept in this browser's localStorage. index.html applies the
 * saved mode before the app loads; this module reads, saves and changes it afterwards.
 */

import { useSyncExternalStore } from "react";

export type Mode = "light" | "dark";

export const MODE_KEY = "accountable-mode";

/** The saved mode. Missing, unknown or unreadable means light. */
export function readSavedMode(): Mode {
  try {
    return localStorage.getItem(MODE_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function saveMode(mode: Mode) {
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    // Storage is blocked: the mode still applies for this visit (MODE-2).
  }
}

const listeners = new Set<() => void>();

export function currentMode(): Mode {
  return document.documentElement.dataset.mode === "dark" ? "dark" : "light";
}

/** Switch the page to `mode`, so the tokens, the browser's own controls and charts follow. */
export function applyMode(mode: Mode) {
  const root = document.documentElement;
  root.dataset.mode = mode;
  root.style.colorScheme = mode;
  listeners.forEach((listener) => listener());
}

export function setMode(mode: Mode) {
  applyMode(mode);
  saveMode(mode);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The current mode. Re-renders the component when it changes, and only then. */
export function useMode(): Mode {
  return useSyncExternalStore(subscribe, currentMode);
}
