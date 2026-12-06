import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { addMonths } from "date-fns";
import { afterEach, beforeEach, vi } from "vitest";
import type { Month } from "../../api/types";
import { toISODate } from "../../lib/dates";
import { renderWithProviders } from "../../test/render";
import { DealsWonChart } from "./DealsWonChart";

// jsdom does no layout, so Recharts would measure its container as 0 wide and draw nothing.
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(400);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(200);
});

afterEach(() => vi.restoreAllMocks());

/** March 2026 to February 2027 with the given deals won. */
function monthsWith(deals: number[]): Month[] {
  return deals.map((won, index) => ({
    month: toISODate(addMonths(new Date(2026, 2, 1), index)),
    revenue_cents: won * 500_000,
    deals_won: won,
  }));
}

function chart() {
  return screen.getByRole("application", { name: "Deals won by month" });
}

test("the month axis shows initials, with each month's full name on hover", () => {
  renderWithProviders(<DealsWonChart months={monthsWith([1, 0, 2, 0, 0, 3, 0, 0, 1, 0, 0, 2])} />);
  const ticks = within(chart()).getAllByText(/^[A-Z][a-z]{2}$/);
  expect(ticks.map((title) => title.textContent)).toEqual([
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
    "Jan",
    "Feb",
  ]);
  const initials = ticks.map((title) => title.parentElement?.firstChild?.textContent).join("");
  expect(initials).toBe("MAMJJASONDJF");
});

test("moving through the chart from the keyboard shows each month's deals and revenue", async () => {
  renderWithProviders(<DealsWonChart months={monthsWith([1, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])} />);
  await userEvent.tab();
  await userEvent.tab();
  expect(chart()).toHaveFocus();
  expect(await screen.findByText("March 2026")).toBeInTheDocument();
  await userEvent.keyboard("{ArrowRight}");
  expect(await screen.findByText("April 2026")).toBeInTheDocument();
  expect(screen.getByText(/won$/)).toHaveTextContent("3 deals won");
  expect(screen.getByText("$15,000")).toBeInTheDocument();
});

test("a single win reads as one deal, counted from the first month", () => {
  renderWithProviders(<DealsWonChart months={monthsWith([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1])} />);
  expect(screen.getByText(/won since/)).toHaveTextContent("1 deal won since March");
});

test("a year with no wins says so over an empty chart", () => {
  renderWithProviders(<DealsWonChart months={monthsWith(Array<number>(12).fill(0))} />);
  expect(screen.getByText(/won since/)).toHaveTextContent("0 deals won since March");
  expect(screen.getByText("No deals won in the last 12 months.")).toBeInTheDocument();
  expect(chart()).toBeInTheDocument();
});
