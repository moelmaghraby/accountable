import { render, screen } from "@testing-library/react";
import { MidnightPanel, Panel } from "./Panel";

test("a titled panel is a region named by its heading, an h2 by default", () => {
  render(
    <Panel title="Deals" actions={<button>Add deal</button>}>
      <p>Deal rows</p>
    </Panel>,
  );
  const region = screen.getByRole("region", { name: "Deals" });
  expect(screen.getByRole("heading", { level: 2, name: "Deals" })).toBeInTheDocument();
  expect(region).toContainElement(screen.getByRole("button", { name: "Add deal" }));
  expect(region).toHaveTextContent("Deal rows");
});

test("a panel's title can be an h3", () => {
  render(
    <Panel title="Overdue" headingLevel={3}>
      <p>Nothing</p>
    </Panel>,
  );
  expect(screen.getByRole("heading", { level: 3, name: "Overdue" })).toBeInTheDocument();
});

test("a panel with only actions has no heading", () => {
  render(
    <Panel actions={<button>Retry</button>}>
      <p>Body</p>
    </Panel>,
  );
  expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
});

test("the midnight panel is a region named by its label", () => {
  render(
    <MidnightPanel label="This month" className="extra">
      <p>Figures</p>
    </MidnightPanel>,
  );
  expect(screen.getByRole("region", { name: "This month" })).toHaveTextContent("Figures");
});
