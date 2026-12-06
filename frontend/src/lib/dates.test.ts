import { formatDateTime, formatLongDate, formatShortDate, monthLabels, timeAgo, toISODate } from "./dates";

test("long and short dates", () => {
  expect(formatLongDate("2026-12-02")).toBe("Wednesday 2 December 2026");
  expect(formatShortDate("2026-12-03")).toBe("3 Dec 2026");
  expect(formatDateTime("2026-12-03T14:30:00")).toBe("3 Dec 2026, 14:30");
});

test("dates are local, not shifted by the time zone", () => {
  expect(toISODate(new Date(2026, 11, 2))).toBe("2026-12-02");
  expect(formatShortDate("2026-01-01")).toBe("1 Jan 2026");
});

test("time ago", () => {
  const now = new Date(2026, 11, 2, 14, 0);
  expect(timeAgo(new Date(2026, 11, 2, 12, 0), now)).toBe("2 hours ago");
  expect(timeAgo(new Date(2026, 11, 2, 13, 59, 30), now)).toBe("Just now");
  expect(timeAgo(new Date(2026, 10, 29, 14, 0), now)).toBe("3 days ago");
});

test("the 12 month labels for a given today", () => {
  const labels = monthLabels("2026-12-02");
  expect(labels).toHaveLength(12);
  expect(labels[0]).toEqual({ month: "2026-01-01", short: "Jan", long: "January 2026" });
  expect(labels[11]).toEqual({ month: "2026-12-01", short: "Dec", long: "December 2026" });
  const march = monthLabels("2027-03-15");
  expect(march[0].month).toBe("2026-04-01");
  expect(march.map((m) => m.short).join(" ")).toBe("Apr May Jun Jul Aug Sep Oct Nov Dec Jan Feb Mar");
});
