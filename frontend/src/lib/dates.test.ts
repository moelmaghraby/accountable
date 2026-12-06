import {
  formatDateTime,
  formatLongDate,
  formatShortDate,
  monthLabels,
  monthLong,
  monthShort,
  timeAgo,
  toISODate,
  toLocalInput,
} from "./dates";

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
  expect(march.map((m) => m.short).join(" ")).toBe(
    "Apr May Jun Jul Aug Sep Oct Nov Dec Jan Feb Mar",
  );
});

test("formatting accepts dates as well as strings", () => {
  const date = new Date(2026, 11, 3, 14, 30);
  expect(formatLongDate(date)).toBe("Thursday 3 December 2026");
  expect(formatShortDate(date)).toBe("3 Dec 2026");
  expect(formatDateTime(date)).toBe("3 Dec 2026, 14:30");
});

test("the value for a datetime-local input", () => {
  expect(toLocalInput(new Date(2026, 0, 5, 9, 7))).toBe("2026-01-05T09:07");
});

test("time ago reads API timestamps and future times", () => {
  const now = new Date(2026, 11, 2, 14, 0);
  expect(timeAgo("2026-12-02T13:00:00", now)).toBe("1 hour ago");
  expect(timeAgo(new Date(2026, 11, 2, 14, 0, 45), now)).toBe("Just now");
  expect(timeAgo(new Date(2026, 11, 4, 14, 0), now)).toBe("in 2 days");
});

test("short and long names of a month", () => {
  expect(monthShort("2026-03-01")).toBe("Mar");
  expect(monthLong("2026-03-01")).toBe("March 2026");
});
