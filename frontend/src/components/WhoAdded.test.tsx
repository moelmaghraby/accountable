import { render, screen } from "@testing-library/react";
import type { Authored } from "../api/types";
import { MARIA, SAM } from "../test/factories";
import { WhoAdded } from "./WhoAdded";

const ADDED = "2026-12-03T10:00:00+00:00";
const CHANGED = "2026-12-05T11:30:00+00:00";

function renderWho(extra: Partial<Authored> = {}) {
  const { container } = render(
    <WhoAdded
      record={{
        created_at: ADDED,
        updated_at: ADDED,
        created_by: null,
        updated_by: null,
        ...extra,
      }}
    />,
  );
  return container;
}

test("a record shows who added it and when (WHO-1)", () => {
  const container = renderWho({ created_by: MARIA, updated_by: MARIA });
  expect(screen.getByText("Added by Maria Lopez on 3 Dec 2026")).toBeInTheDocument();
  expect(screen.queryByText(/Last changed/)).not.toBeInTheDocument();
  expect(container).toHaveTextContent(/^Added by Maria Lopez on 3 Dec 2026$/);
});

test("a record changed since shows who last changed it, on the next line (WHO-1)", () => {
  renderWho({ created_by: MARIA, updated_by: SAM, updated_at: CHANGED });
  const lines = screen.getAllByRole("paragraph");
  expect(lines.map((line) => line.textContent)).toEqual([
    "Added by Maria Lopez on 3 Dec 2026",
    "Last changed by Sam Lee on 5 Dec 2026",
  ]);
});

test("a record changed later by the person who added it says so", () => {
  renderWho({ created_by: SAM, updated_by: SAM, updated_at: CHANGED });
  expect(screen.getByText("Last changed by Sam Lee on 5 Dec 2026")).toBeInTheDocument();
});

test("a record changed by someone else in the same second still says who changed it", () => {
  renderWho({ created_by: SAM, updated_by: MARIA });
  expect(screen.getByText("Last changed by Maria Lopez on 3 Dec 2026")).toBeInTheDocument();
});

test("the sample data shows when it was added with no name (WHO-2)", () => {
  const container = renderWho();
  expect(container).toHaveTextContent(/^Added on 3 Dec 2026$/);
});

test("the sample data shows who changed it once someone has (WHO-2)", () => {
  renderWho({ updated_by: SAM, updated_at: CHANGED });
  const lines = screen.getAllByRole("paragraph");
  expect(lines.map((line) => line.textContent)).toEqual([
    "Added on 3 Dec 2026",
    "Last changed by Sam Lee on 5 Dec 2026",
  ]);
});
