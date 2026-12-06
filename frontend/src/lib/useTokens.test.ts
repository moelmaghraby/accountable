import { act, renderHook } from "@testing-library/react";
import { applyMode } from "./mode";
import { readTokens, useTokens } from "./useTokens";

afterEach(() => {
  document.documentElement.style.removeProperty("--ink");
  applyMode("light");
});

test("reads each color token from the page's custom properties", () => {
  document.documentElement.style.setProperty("--ink", " #1a1a2e ");
  expect(readTokens().ink).toBe("#1a1a2e");
});

test("falls back to a var() reference when a token isn't defined", () => {
  expect(readTokens()["sea-green"]).toBe("var(--sea-green)");
});

test("the hook keeps the same tokens between renders while the mode stays the same", () => {
  document.documentElement.style.setProperty("--ink", "#1a1a2e");
  const { result, rerender } = renderHook(() => useTokens());
  const first = result.current;
  document.documentElement.style.setProperty("--ink", "#000000");
  rerender();
  expect(result.current).toBe(first);
  expect(result.current.ink).toBe("#1a1a2e");
});

test("the hook reads the tokens again when the mode changes", () => {
  document.documentElement.style.setProperty("--ink", "#073b4c");
  const { result } = renderHook(() => useTokens());
  document.documentElement.style.setProperty("--ink", "#cdd8db");
  act(() => applyMode("dark"));
  expect(result.current.ink).toBe("#cdd8db");
});
