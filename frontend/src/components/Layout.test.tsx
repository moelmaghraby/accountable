import { render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { Layout } from "./Layout";

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<p>Dashboard content</p>} />
          <Route path="/deals/*" element={<p>Deals content</p>} />
          <Route path="*" element={<p>Not found</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

test("the top bar links to the five sections", () => {
  renderAt("/");
  const nav = screen.getByRole("navigation", { name: "Sections" });
  expect(
    within(nav)
      .getAllByRole("link")
      .map((link) => link.textContent),
  ).toEqual(["Dashboard", "Pipeline", "Deals", "Contacts", "Organizations"]);
});

test("the current section is marked, including on a record inside it", () => {
  renderAt("/deals/7");
  const nav = screen.getByRole("navigation", { name: "Sections" });
  expect(within(nav).getByRole("link", { name: "Deals" })).toHaveAttribute("aria-current", "page");
  expect(within(nav).getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current");
});

test("the page's content sits in main, which the skip link targets", () => {
  renderAt("/");
  expect(screen.getByRole("link", { name: "Skip to content" })).toHaveAttribute("href", "#main");
  const main = screen.getByRole("main");
  expect(main).toHaveAttribute("id", "main");
  expect(main).toHaveTextContent("Dashboard content");
});

test.each(["/", "/deals/7", "/no/such/page"])(
  "on %s the top bar ends with the mode button, after the sections",
  (path) => {
    renderAt(path);
    const topBar = screen.getByRole("banner");
    const nav = within(topBar).getByRole("navigation", { name: "Sections" });
    const modeButton = within(topBar).getByRole("button", { name: "Dark mode" });
    expect(nav.compareDocumentPosition(modeButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  },
);
