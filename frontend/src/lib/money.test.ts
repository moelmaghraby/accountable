import { centsToInput, formatMoney, formatMoneyAxis, formatPercent, parseDollars } from "./money";

test("formatMoney shows dollars with the currency, cents only when present", () => {
  expect(formatMoney(1250000)).toBe("$12,500");
  expect(formatMoney(0)).toBe("$0");
  expect(formatMoney(1250050)).toBe("$12,500.50");
  expect(formatMoney(5)).toBe("$0.05");
});

test("axis labels", () => {
  expect(formatMoneyAxis(0)).toBe("$0");
  expect(formatMoneyAxis(50000)).toBe("$500");
  expect(formatMoneyAxis(10000000)).toBe("$100k");
  expect(formatMoneyAxis(250000)).toBe("$2.5k");
  expect(formatMoneyAxis(120000000)).toBe("$1.2M");
  expect(formatMoneyAxis(100000000)).toBe("$1M");
});

test("parseDollars accepts dollars with or without commas", () => {
  expect(parseDollars("12500")).toBe(1250000);
  expect(parseDollars("12,500")).toBe(1250000);
  expect(parseDollars("$12,500")).toBe(1250000);
  expect(parseDollars(" 0 ")).toBe(0);
  expect(parseDollars("12500.5")).toBe(1250050);
  expect(parseDollars("1,234,567.89")).toBe(123456789);
});

test("parseDollars rejects anything else", () => {
  expect(parseDollars("12.5.0")).toBeNull();
  expect(parseDollars("-5")).toBeNull();
  expect(parseDollars("")).toBeNull();
  expect(parseDollars("abc")).toBeNull();
  expect(parseDollars("12,50")).toBeNull();
  expect(parseDollars("1.234")).toBeNull();
});

test("centsToInput round-trips through parseDollars", () => {
  expect(centsToInput(1250000)).toBe("12,500");
  expect(centsToInput(1250050)).toBe("12,500.50");
  expect(parseDollars(centsToInput(1250050))).toBe(1250050);
  expect(centsToInput(null)).toBe("");
});

test("formatPercent", () => {
  expect(formatPercent(0.184)).toBe("18%");
  expect(formatPercent(1)).toBe("100%");
  expect(formatPercent(null)).toBe("–");
});

test("axis labels for negative amounts keep the sign", () => {
  expect(formatMoneyAxis(-50000)).toBe("-$500");
  expect(formatMoneyAxis(-250000)).toBe("-$2.5k");
  expect(formatMoneyAxis(-120000000)).toBe("-$1.2M");
});

test("centsToInput shows nothing for a missing value", () => {
  expect(centsToInput(undefined)).toBe("");
  expect(centsToInput(5)).toBe("0.05");
});

test("parseDollars rejects values too large to store exactly", () => {
  expect(parseDollars("99999999999999999")).toBeNull();
});

test("formatPercent shows a dash for a missing share", () => {
  expect(formatPercent(undefined)).toBe("–");
});
