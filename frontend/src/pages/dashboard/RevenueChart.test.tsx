import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, vi } from "vitest";
import type { Month } from "../../api/types";
import { renderWithProviders } from "../../test/render";
import { RevenueChart } from "./RevenueChart";

// jsdom does no layout, so Recharts would measure its container as 0 wide and draw nothing.
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1200);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(260);
});

afterEach(() => vi.restoreAllMocks());

/** January to December 2026 with the given revenue in dollars. */
function monthsWith(dollars: number[]): Month[] {
  return dollars.map((amount, index) => ({
    month: `2026-${String(index + 1).padStart(2, "0")}-01`,
    revenue_cents: amount * 100,
    deals_won: amount > 0 ? 1 : 0,
  }));
}

const rising = monthsWith([10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120].map((n) => n * 1000));

function chart() {
  return screen.getByRole("application");
}

test("shows the year's revenue and the months it covers", () => {
  renderWithProviders(<RevenueChart months={rising} />);
  expect(screen.getByRole("region", { name: "Revenue won" })).toHaveTextContent(
    "$780,000 won from January to December 2026",
  );
});

test("plots every month and labels the highest one with its revenue", () => {
  renderWithProviders(<RevenueChart months={rising} />);
  for (const label of ["Jan", "Jun", "Dec"]) {
    expect(within(chart()).getByText(label)).toBeInTheDocument();
  }
  expect(within(chart()).getByText("$120,000")).toBeInTheDocument();
  expect(within(chart()).queryByText("$110,000")).not.toBeInTheDocument();
});

test("the highest month's label lines up with its point at either end so it isn't cut off", () => {
  const anchorFor = (dollars: number[]) => {
    const { unmount } = renderWithProviders(<RevenueChart months={monthsWith(dollars)} />);
    const anchor = within(chart()).getByText("$9,000").getAttribute("text-anchor");
    unmount();
    return anchor;
  };
  const quiet = Array<number>(12).fill(1000);
  expect(anchorFor([9000, ...quiet.slice(1)])).toBe("start");
  expect(anchorFor([...quiet.slice(0, 5), 9000, ...quiet.slice(6)])).toBe("middle");
  expect(anchorFor([...quiet.slice(1), 9000])).toBe("end");
});

test("moving through the chart from the keyboard shows each month's figures", async () => {
  renderWithProviders(<RevenueChart months={rising} />);
  await userEvent.tab();
  await userEvent.tab();
  expect(chart()).toHaveFocus();
  expect(await screen.findByText("January 2026")).toBeInTheDocument();
  await userEvent.keyboard("{ArrowRight}");
  expect(await screen.findByText("February 2026")).toBeInTheDocument();
  expect(screen.getByText("$20,000")).toBeInTheDocument();
});

test('"View as table" shows the months as a table, and switches back', async () => {
  renderWithProviders(<RevenueChart months={rising} />);
  await userEvent.click(screen.getByRole("button", { name: "View as table" }));
  const table = screen.getByRole("table", { name: "Revenue won and deals won by month" });
  expect(within(table).getAllByRole("row")).toHaveLength(13);
  expect(screen.queryByRole("application")).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "View as chart" }));
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
  expect(chart()).toBeInTheDocument();
});

test("a year with no wins says so over an empty chart", () => {
  renderWithProviders(<RevenueChart months={monthsWith(Array<number>(12).fill(0))} />);
  expect(screen.getByRole("region", { name: "Revenue won" })).toHaveTextContent(
    "$0 won from January to December 2026",
  );
  expect(screen.getByText("No deals won in the last 12 months.")).toBeInTheDocument();
});
