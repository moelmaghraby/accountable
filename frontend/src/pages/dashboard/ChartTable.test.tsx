import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Month } from "../../api/types";
import { renderWithProviders } from "../../test/render";
import { DealsWonChart } from "./DealsWonChart";

const months: Month[] = Array.from({ length: 12 }, (_, i) => ({
  month: `2026-${String(i + 1).padStart(2, "0")}-01`,
  revenue_cents: (i + 1) * 1_000_000,
  deals_won: i % 3,
}));

test('"View as table" shows the same 12 months and figures, and switches back', async () => {
  renderWithProviders(<DealsWonChart months={months} />);
  await userEvent.click(screen.getByRole("button", { name: "View as table" }));
  const rows = within(screen.getByRole("table")).getAllByRole("row").slice(1);
  expect(rows).toHaveLength(12);
  expect(rows[0]).toHaveTextContent("January 2026");
  expect(rows[0]).toHaveTextContent("0");
  expect(rows[0]).toHaveTextContent("$10,000");
  expect(rows[11]).toHaveTextContent("December 2026");
  expect(rows[11]).toHaveTextContent("$120,000");
  expect(within(rows[11]).getAllByRole("cell")[0]).toHaveTextContent("2");
  await userEvent.click(screen.getByRole("button", { name: "View as chart" }));
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
});

test("the total and the empty message", async () => {
  const { unmount } = renderWithProviders(<DealsWonChart months={months} />);
  expect(screen.getByText(/deals won since January/)).toHaveTextContent(
    "12 deals won since January",
  );
  unmount();
  renderWithProviders(
    <DealsWonChart months={months.map((m) => ({ ...m, revenue_cents: 0, deals_won: 0 }))} />,
  );
  expect(screen.getByText("No deals won in the last 12 months.")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "View as table" }));
  expect(screen.getByText("No deals won in the last 12 months.")).toBeInTheDocument();
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
});
