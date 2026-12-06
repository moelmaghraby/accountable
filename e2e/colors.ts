import type { Locator } from "@playwright/test";
import { api } from "./helpers";

/** The computed values of some CSS properties on one element. */
export function readStyle(locator: Locator, ...properties: string[]): Promise<Record<string, string>> {
  return locator.evaluate(
    (element, names) => {
      const style = getComputedStyle(element);
      return Object.fromEntries(names.map((name) => [name, style.getPropertyValue(name)]));
    },
    properties,
  );
}

/** The first deal whose timeline has a follow-up already marked done. */
export async function firstDoneFollowUpDeal(): Promise<number> {
  const deals = await api<Array<{ id: number }>>("/deals");
  for (const deal of deals) {
    const timeline = await api<Array<{ follow_up_done?: boolean; follow_up_date?: string | null }>>(`/deals/${deal.id}/timeline`);
    if (timeline.some((entry) => entry.follow_up_date && entry.follow_up_done)) return deal.id;
  }
  throw new Error("No deal has a done follow-up in the sample data");
}

/** The WCAG contrast ratio between two opaque colors, as the browser reports them ("rgb(r, g, b)"). */
export function contrast(first: string, second: string): number {
  const [lighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

function luminance(color: string): number {
  const channels = color.match(/^rgb\((\d+), (\d+), (\d+)\)$/);
  if (!channels) throw new Error(`Not an opaque rgb() color: ${color}`);
  const [r, g, b] = channels.slice(1).map((channel) => {
    const value = Number(channel) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
