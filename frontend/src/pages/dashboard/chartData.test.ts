import type { Month } from "../../api/types";
import { chartPoints, highestIndex, monthRange } from "./chartData";

function monthsFrom(firsts: string[], revenue: number[] = []): Month[] {
  return firsts.map((month, index) => ({
    month,
    revenue_cents: revenue[index] ?? 0,
    deals_won: revenue[index] ? 1 : 0,
  }));
}

test("chart points carry short and long labels, and only the last month is current", () => {
  const points = chartPoints(monthsFrom(["2026-11-01", "2026-12-01"], [500, 700]));
  expect(points).toEqual([
    {
      month: "2026-11-01",
      revenue_cents: 500,
      deals_won: 1,
      label: "Nov",
      long: "November 2026",
      current: false,
    },
    {
      month: "2026-12-01",
      revenue_cents: 700,
      deals_won: 1,
      label: "Dec",
      long: "December 2026",
      current: true,
    },
  ]);
});

test("the month range names the year once when both ends share it", () => {
  expect(monthRange(monthsFrom(["2026-01-01", "2026-06-01", "2026-12-01"]))).toBe(
    "from January to December 2026",
  );
});

test("the month range names both years when it crosses a new year", () => {
  expect(monthRange(monthsFrom(["2026-03-01", "2027-02-01"]))).toBe(
    "from March 2026 to February 2027",
  );
});

test("the month range is empty without months", () => {
  expect(monthRange([])).toBe("");
});

test("the highest month is the first with the largest positive figure", () => {
  const points = chartPoints(
    monthsFrom(["2026-01-01", "2026-02-01", "2026-03-01", "2026-04-01"], [300, 900, 900, 100]),
  );
  expect(highestIndex(points, "revenue_cents")).toBe(1);
});

test("there is no highest month when every figure is zero", () => {
  const points = chartPoints(monthsFrom(["2026-01-01", "2026-02-01"]));
  expect(highestIndex(points, "deals_won")).toBe(-1);
});
