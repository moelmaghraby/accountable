import { act, renderHook } from "@testing-library/react";
import { vi } from "vitest";
import { applyMode, saveMode, useMode } from "./mode";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  applyMode("light");
});

function storageCantBeWritten() {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Storage is blocked", "SecurityError");
  });
}

test("saving keeps the mode under accountable-mode", () => {
  saveMode("dark");
  expect(localStorage.getItem("accountable-mode")).toBe("dark");
});

test("saving to storage that can't be written doesn't throw", () => {
  storageCantBeWritten();
  expect(() => saveMode("dark")).not.toThrow();
});

test("applying a mode sets data-mode and color-scheme on <html>, and back", () => {
  const root = document.documentElement;
  applyMode("dark");
  expect(root).toHaveAttribute("data-mode", "dark");
  expect(root.style.colorScheme).toBe("dark");
  applyMode("light");
  expect(root).toHaveAttribute("data-mode", "light");
  expect(root.style.colorScheme).toBe("light");
});

test("useMode re-renders when the mode changes, and only then", () => {
  let renders = 0;
  const { result } = renderHook(() => {
    renders += 1;
    return useMode();
  });
  expect(result.current).toBe("light");
  const before = renders;

  act(() => applyMode("dark"));
  expect(result.current).toBe("dark");
  expect(renders).toBe(before + 1);

  act(() => applyMode("dark"));
  expect(renders).toBe(before + 1);
});
