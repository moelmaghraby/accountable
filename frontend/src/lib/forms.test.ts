import { changedBody, emptyToNull } from "./forms";

const body = { name: "Acme renewal", value_cents: 1_250_000, stage: "new" };

test("changedBody keeps only the changed fields", () => {
  expect(changedBody(body, ["name"])).toEqual({ name: "Acme renewal" });
  expect(changedBody(body, [])).toEqual({});
});

test("changedBody renames form fields to their API names", () => {
  expect(changedBody(body, ["value", "stage"], { value: "value_cents" })).toEqual({
    value_cents: 1_250_000,
    stage: "new",
  });
});

test("changedBody ignores changed fields the body doesn't have", () => {
  expect(changedBody(body, ["notes", "name"])).toEqual({ name: "Acme renewal" });
});

test("emptyToNull trims text and turns blank text into null", () => {
  expect(emptyToNull("  Maria  ")).toBe("Maria");
  expect(emptyToNull("   ")).toBeNull();
  expect(emptyToNull("")).toBeNull();
  expect(emptyToNull(null)).toBeNull();
  expect(emptyToNull(undefined)).toBeNull();
});
