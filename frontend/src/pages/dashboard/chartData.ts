import type { Month } from "../../api/types";
import { monthLong, monthShort } from "../../lib/dates";

export interface ChartPoint extends Month {
  label: string;
  long: string;
  current: boolean;
}

/** The 12 months, oldest first, with labels; the last is the current month. */
export function chartPoints(months: Month[]): ChartPoint[] {
  return months.map((m, index) => ({
    ...m,
    label: monthShort(m.month),
    long: monthLong(m.month),
    current: index === months.length - 1,
  }));
}

/** "from January to December 2026", or "from March 2026 to February 2027". */
export function monthRange(months: Month[]): string {
  if (months.length === 0) return "";
  const first = monthLong(months[0].month);
  const last = monthLong(months[months.length - 1].month);
  const [firstName, firstYear] = first.split(" ");
  return firstYear === last.split(" ")[1]
    ? `from ${firstName} to ${last}`
    : `from ${first} to ${last}`;
}

export function highestIndex(points: ChartPoint[], key: "revenue_cents" | "deals_won"): number {
  let best = -1;
  points.forEach((point, index) => {
    if (point[key] > 0 && (best < 0 || point[key] > points[best][key])) best = index;
  });
  return best;
}
