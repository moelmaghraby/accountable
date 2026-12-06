import { act, renderHook } from "@testing-library/react";
import { vi } from "vitest";
import { applyMode, MODE_KEY, readSavedMode, saveMode, useMode } from "./mode";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  applyMode("light");
});

function storageThrows(method: "getItem" | "setItem") {
  vi.spyOn(Storage.prototype, method).mockImplementation(() => {
    throw new DOMException("Storage is blocked", "SecurityError");
  });
}

test("no saved mode reads as light", () => {
  expect(readSavedMode()).toBe("light");
});

test.each(["light", "dark"] as const)("a saved %s reads as itself", (mode) => {
  localStorage.setItem(MODE_KEY, mode);
  expect(readSavedMode()).toBe(mode);
});

test("an unknown saved value reads as light", () => {
  localStorage.setItem(MODE_KEY, "blue");
  expect(readSavedMode()).toBe("light");
});

test("storage that can't be read means light", () => {
  storageThrows("getItem");
  expect(readSavedMode()).toBe("light");
});

test("saving keeps the mode under accountable-mode", () => {
  saveMode("dark");
  expect(localStorage.getItem("accountable-mode")).toBe("dark");
});

test("saving to storage that can't be written doesn't throw", () => {
  storageThrows("setItem");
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
