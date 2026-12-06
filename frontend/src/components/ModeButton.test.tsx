import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { applyMode, MODE_KEY } from "../lib/mode";
import { ModeButton } from "./ModeButton";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  applyMode("light");
});

/** What index.html does before the app loads when dark mode is saved. */
function loadSavedDarkMode() {
  localStorage.setItem(MODE_KEY, "dark");
  applyMode("dark");
}

function icon(button: HTMLElement) {
  return button.querySelector("svg")?.getAttribute("class");
}

test("in light mode it offers dark mode, with a moon", () => {
  render(<ModeButton />);
  const button = screen.getByRole("button", { name: "Dark mode" });
  expect(icon(button)).toContain("lucide-moon");
});

test("when dark mode is saved it offers light mode, with a sun", () => {
  loadSavedDarkMode();
  render(<ModeButton />);
  const button = screen.getByRole("button", { name: "Light mode" });
  expect(icon(button)).toContain("lucide-sun");
});

test("a click switches to dark and saves it, and a second click goes back", async () => {
  render(<ModeButton />);
  await userEvent.click(screen.getByRole("button", { name: "Dark mode" }));
  expect(document.documentElement).toHaveAttribute("data-mode", "dark");
  expect(localStorage.getItem(MODE_KEY)).toBe("dark");

  await userEvent.click(screen.getByRole("button", { name: "Light mode" }));
  expect(document.documentElement).toHaveAttribute("data-mode", "light");
  expect(localStorage.getItem(MODE_KEY)).toBe("light");
});

test("Enter and Space switch it too, and focus stays on the button", async () => {
  render(<ModeButton />);
  const button = screen.getByRole("button", { name: "Dark mode" });
  button.focus();
  await userEvent.keyboard("{Enter}");
  expect(button).toHaveAccessibleName("Light mode");
  expect(button).toHaveFocus();
  await userEvent.keyboard(" ");
  expect(button).toHaveAccessibleName("Dark mode");
  expect(button).toHaveFocus();
});

test("with storage that can't be written, a click still switches the mode", async () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Storage is blocked", "SecurityError");
  });
  render(<ModeButton />);
  await userEvent.click(screen.getByRole("button", { name: "Dark mode" }));
  expect(document.documentElement).toHaveAttribute("data-mode", "dark");
  expect(screen.getByRole("button", { name: "Light mode" })).toBeInTheDocument();
});
