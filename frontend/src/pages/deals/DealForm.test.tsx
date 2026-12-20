import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, vi } from "vitest";
import type { Deal } from "../../api/types";
import { contact, deal } from "../../test/factories";
import { mockFetch, renderWithProviders } from "../../test/render";
import { DealForm } from "./DealForm";

const organizations = [
  { id: 1, name: "Brightwater Analytics" },
  { id: 2, name: "Halcyon Health" },
];
const contacts = [
  contact({ id: 11, name: "Ana Other", organization_id: 2 }),
  contact({ id: 12, name: "Ben Bright", organization_id: 1 }),
  contact({ id: 13, name: "Cara Bright", organization_id: 1 }),
];

function setup() {
  const calls = mockFetch({
    "GET /organizations": () => organizations,
    "GET /contacts": () => contacts,
    "POST /deals": (body) => ({ id: 99, ...(body as object) }),
  });
  renderWithProviders(<DealForm open onOpenChange={() => {}} />);
  return calls;
}

test("choosing a stage fills its probability; a typed probability is kept until the stage changes again", async () => {
  setup();
  const stage = await screen.findByRole("combobox", { name: /Stage/ });
  const probability = screen.getByRole("textbox", { name: /Probability/ });
  expect(probability).toHaveValue("10");
  await userEvent.selectOptions(stage, "proposal");
  expect(probability).toHaveValue("50");
  await userEvent.clear(probability);
  await userEvent.type(probability, "65");
  await userEvent.type(screen.getByRole("textbox", { name: /Name/ }), "Renewal");
  expect(probability).toHaveValue("65");
  await userEvent.selectOptions(stage, "negotiation");
  expect(probability).toHaveValue("75");
});

test("choosing Won fills today's close date", async () => {
  setup();
  await userEvent.selectOptions(await screen.findByRole("combobox", { name: /Stage/ }), "won");
  const today = new Date();
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  expect(screen.getByLabelText(/Close date/)).toHaveValue(iso);
});

test("the chosen organization's contacts are listed first", async () => {
  setup();
  await waitFor(() =>
    expect(screen.getByRole("button", { name: /Organization/ })).toBeInTheDocument(),
  );
  await userEvent.click(screen.getByRole("button", { name: /Organization/ }));
  await userEvent.click(await screen.findByRole("option", { name: "Brightwater Analytics" }));
  await userEvent.click(screen.getByRole("button", { name: /Main contact/ }));
  const heading = await screen.findByText("Contacts at Brightwater Analytics");
  const list = heading.closest("[cmdk-list]") as HTMLElement;
  expect(
    within(list)
      .getAllByRole("option")
      .map((o) => o.textContent),
  ).toEqual(["None", "Ben Bright", "Cara Bright", "Ana Other"]);
});

test("value takes dollars and is sent in cents", async () => {
  const calls = setup();
  await userEvent.type(await screen.findByRole("textbox", { name: /Name/ }), "Clinic rollout");
  await userEvent.type(screen.getByRole("textbox", { name: /Value/ }), "12,500");
  await userEvent.click(screen.getByRole("button", { name: "Save deal" }));
  await waitFor(() => expect(calls.some((c) => c.method === "POST")).toBe(true));
  expect(calls.find((c) => c.method === "POST")!.body).toEqual({
    name: "Clinic rollout",
    organization_id: null,
    main_contact_id: null,
    stage: "new",
    value_cents: 1250000,
    probability: 10,
    close_date: null,
  });
});

test("a value below zero is refused", async () => {
  setup();
  await userEvent.type(await screen.findByRole("textbox", { name: /Name/ }), "X");
  await userEvent.type(screen.getByRole("textbox", { name: /Value/ }), "-5");
  await userEvent.click(screen.getByRole("button", { name: "Save deal" }));
  expect(await screen.findByText("Enter a value of $0 or more")).toBeInTheDocument();
});

function setupEdit(existing: Deal) {
  const calls = mockFetch({
    "GET /organizations": () => organizations,
    "GET /contacts": () => contacts,
    [`PATCH /deals/${existing.id}`]: (body) => ({ ...existing, ...(body as object) }),
  });
  renderWithProviders(<DealForm open onOpenChange={() => {}} deal={existing} />);
  return calls;
}

async function savedPatch(calls: ReturnType<typeof mockFetch>) {
  await userEvent.click(screen.getByRole("button", { name: "Save deal" }));
  await waitFor(() => expect(calls.some((c) => c.method === "PATCH")).toBe(true));
  return calls.find((c) => c.method === "PATCH")!.body;
}

test("a stage change keeps a probability typed back to its old value (RULE-2)", async () => {
  const calls = setupEdit(deal("qualified", { probability: 25, close_date: "2026-12-20" }));
  const probability = await screen.findByRole("textbox", { name: /Probability/ });
  await userEvent.selectOptions(screen.getByRole("combobox", { name: /Stage/ }), "proposal");
  expect(probability).toHaveValue("50");
  await userEvent.clear(probability);
  await userEvent.type(probability, "25");
  expect(await savedPatch(calls)).toEqual({
    stage: "proposal",
    probability: 25,
    close_date: "2026-12-20",
  });
});

test("moving a Won deal to Lost saves the close date the form shows (RULE-3)", async () => {
  const calls = setupEdit(deal("won", { close_date: "2026-10-01", closed_at: "2026-10-01" }));
  await userEvent.selectOptions(await screen.findByRole("combobox", { name: /Stage/ }), "lost");
  expect(screen.getByLabelText(/Close date/)).toHaveValue("2026-10-01");
  expect(await savedPatch(calls)).toEqual({
    stage: "lost",
    probability: 0,
    close_date: "2026-10-01",
  });
});

afterEach(() => vi.useRealTimers());

test("choosing Won and then an open stage puts the old close date back", async () => {
  // Only the clock: Won dates the deal today, which must differ from the old close date.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 3, 14, 30));
  setupEdit(deal("qualified", { close_date: "2026-12-20" }));
  const stage = await screen.findByRole("combobox", { name: /Stage/ });
  await userEvent.selectOptions(stage, "won");
  expect(screen.getByLabelText(/Close date/)).toHaveValue("2026-12-03");
  await userEvent.selectOptions(stage, "negotiation");
  expect(screen.getByLabelText(/Close date/)).toHaveValue("2026-12-20");
});

test("an edit that doesn't change the stage sends only the changed fields", async () => {
  const calls = setupEdit(deal("qualified", { close_date: "2026-12-20" }));
  const name = await screen.findByRole("textbox", { name: /Name/ });
  await userEvent.clear(name);
  await userEvent.type(name, "Renamed");
  expect(await savedPatch(calls)).toEqual({ name: "Renamed" });
});
