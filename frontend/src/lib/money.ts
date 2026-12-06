/** Money is stored in whole cents and shown in US dollars, always with the currency (RULE-15). */

const whole = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});
const withCents = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** `$12,500` in tables and cards; cents show only when the value has them. */
export function formatMoney(cents: number): string {
  return cents % 100 === 0 ? whole.format(cents / 100) : withCents.format(cents / 100);
}

function trim(value: number): string {
  return value.toFixed(1).replace(/\.0$/, "");
}

/** Short labels for chart axes: `$0`, `$500`, `$100k`, `$1.2M`. */
export function formatMoneyAxis(cents: number): string {
  const dollars = Math.round(cents / 100);
  const sign = dollars < 0 ? "-" : "";
  const size = Math.abs(dollars);
  if (size >= 1_000_000) return `${sign}$${trim(size / 1_000_000)}M`;
  if (size >= 1_000) return `${sign}$${trim(size / 1_000)}k`;
  return `${sign}$${size}`;
}

/** Dollars as typed in a form, for showing a stored value: `12500` or `12500.50`. */
export function centsToInput(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "";
  const dollars = Math.floor(cents / 100);
  const rest = cents % 100;
  const grouped = dollars.toLocaleString("en-US");
  return rest === 0 ? grouped : `${grouped}.${String(rest).padStart(2, "0")}`;
}

/**
 * Parse dollars typed in a form, with or without commas and a `$` sign (FORM-4).
 * Returns cents, or null when the text isn't a value of $0 or more.
 */
export function parseDollars(text: string): number | null {
  const cleaned = text.trim().replace(/^\$/, "").trim();
  if (!/^(\d{1,3}(,\d{3})+|\d+)(\.\d{1,2})?$/.test(cleaned)) return null;
  const [dollars, cents = ""] = cleaned.replace(/,/g, "").split(".");
  const value = Number(dollars) * 100 + Number(cents.padEnd(2, "0") || "0");
  return Number.isSafeInteger(value) ? value : null;
}

/** A share (0 to 1) as a whole percentage: `18%`. */
export function formatPercent(share: number | null | undefined): string {
  if (share === null || share === undefined) return "–";
  return `${Math.round(share * 100)}%`;
}
