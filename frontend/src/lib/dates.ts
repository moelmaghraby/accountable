/** Dates as shown on screen. API dates are `YYYY-MM-DD` strings in the computer's local time. */

import { addMonths, differenceInSeconds, format, formatDistanceStrict, parseISO } from "date-fns";

/** A `YYYY-MM-DD` string as a local date (not UTC). */
export function parseDate(value: string): Date {
  return parseISO(value);
}

export function toISODate(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

/** The value for a `datetime-local` input. */
export function toLocalInput(date: Date): string {
  return format(date, "yyyy-MM-dd'T'HH:mm");
}

/** "Wednesday 2 December 2026" */
export function formatLongDate(value: string | Date): string {
  return format(typeof value === "string" ? parseDate(value) : value, "EEEE d MMMM yyyy");
}

/** "3 Dec 2026" */
export function formatShortDate(value: string | Date): string {
  return format(typeof value === "string" ? parseDate(value) : value, "d MMM yyyy");
}

/** "3 Dec 2026, 14:30" */
export function formatDateTime(value: string | Date): string {
  return format(typeof value === "string" ? parseISO(value) : value, "d MMM yyyy, HH:mm");
}

/** "2 hours ago" */
export function timeAgo(value: string | Date, now: Date = new Date()): string {
  const date = typeof value === "string" ? parseISO(value) : value;
  const seconds = differenceInSeconds(now, date);
  if (seconds < 60 && seconds > -60) return "Just now";
  return formatDistanceStrict(date, now, { addSuffix: true, roundingMethod: "floor" });
}

export interface MonthLabel {
  /** `YYYY-MM-01` */
  month: string;
  /** "Jan" */
  short: string;
  /** "January 2026" */
  long: string;
}

/** The 12 months up to and including today's month. */
export function monthLabels(today: string): MonthLabel[] {
  const first = parseDate(today.slice(0, 8) + "01");
  return Array.from({ length: 12 }, (_, index) => {
    const month = addMonths(first, index - 11);
    return {
      month: toISODate(month),
      short: format(month, "MMM"),
      long: format(month, "MMMM yyyy"),
    };
  });
}

/** "Jan" or "January 2026" for a `YYYY-MM-01` month. */
export function monthShort(month: string): string {
  return format(parseDate(month), "MMM");
}

export function monthLong(month: string): string {
  return format(parseDate(month), "MMMM yyyy");
}
