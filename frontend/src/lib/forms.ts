/** Small helpers for turning form values into API bodies. */

/** Only the fields in `changed`, renamed through `rename` (such as value → value_cents). */
export function changedBody<B extends Record<string, unknown>>(
  body: B,
  changed: string[],
  rename: Record<string, keyof B> = {},
): Partial<B> {
  const result: Partial<B> = {};
  for (const key of changed) {
    const target = (rename[key] ?? key) as keyof B;
    if (target in body) result[target] = body[target];
  }
  return result;
}

export function emptyToNull(value: string | null | undefined): string | null {
  const trimmed = (value ?? "").trim();
  return trimmed === "" ? null : trimmed;
}
