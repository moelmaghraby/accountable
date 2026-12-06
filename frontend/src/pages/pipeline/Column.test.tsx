import { DndContext } from "@dnd-kit/core";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { deal } from "../../test/factories";
import { renderWithProviders } from "../../test/render";
import { STAGE_INFO, STAGES, type Stage } from "../../lib/stages";
import { Column } from "./Column";

function renderColumn(
  stage: Stage,
  cards = [deal(stage)],
  totals = { count: cards.length, value_cents: 4_712_500, expected_cents: 2_356_250 },
) {
  const onAdd = vi.fn();
  renderWithProviders(
    <DndContext>
      <Column stage={stage} totals={totals} cards={cards} onAdd={onAdd} />
    </DndContext>,
  );
  return onAdd;
}

test("the heading shows the count, total and expected revenue", () => {
  renderColumn("proposal", [deal("proposal"), deal("proposal")]);
  const heading = screen.getByRole("heading", { name: /Proposal/ });
  expect(heading).toHaveTextContent("Proposal2");
  expect(screen.getByLabelText("2 deals")).toBeInTheDocument();
  expect(screen.getByText("$47,125")).toBeInTheDocument();
  expect(screen.getByText("Expected $23,562.50")).toBeInTheDocument();
});

test('"+" has its label and adds a deal at that stage', async () => {
  const onAdd = renderColumn("proposal");
  await userEvent.click(screen.getByRole("button", { name: "Add deal to Proposal" }));
  expect(onAdd).toHaveBeenCalledWith("proposal");
});

test.each(STAGES)('the %s heading has its labelled "+" button', (stage) => {
  renderColumn(stage);
  expect(
    screen.getByRole("button", { name: `Add deal to ${STAGE_INFO[stage].label}` }),
  ).toBeInTheDocument();
});

test.each([
  ["new", "addOnLight"],
  ["qualified", "addOnLight"],
  ["proposal", "addOnLight"],
  ["negotiation", "addOnDark"],
  ["won", "addOnStrong"],
  ["lost", "addOnDark"],
] as const)('the %s "+" takes the wash for its fill, the mode-aware one on Won', (stage, wash) => {
  renderColumn(stage);
  expect(screen.getByRole("button", { name: /^Add deal to/ })).toHaveClass(wash);
});

test("an empty column says so, with Add deal", async () => {
  const onAdd = renderColumn("proposal", [], { count: 0, value_cents: 0, expected_cents: 0 });
  expect(screen.getByText("No deals in Proposal.")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Add deal" }));
  expect(onAdd).toHaveBeenCalledWith("proposal");
});

test("Won ends with the 90-day note and its link", () => {
  renderColumn("won", [], { count: 0, value_cents: 0, expected_cents: 0 });
  expect(screen.getByText("No deals won in the last 90 days.")).toBeInTheDocument();
  expect(screen.getByText(/Deals closed more than 90 days ago are in/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Deals" })).toHaveAttribute("href", "/deals?stage=won");
});

test("open columns have no 90-day note", () => {
  renderColumn("negotiation");
  expect(screen.queryByText(/90 days/)).not.toBeInTheDocument();
});

test("a long column renders its first batch of cards, counting them all", () => {
  const cards = Array.from({ length: 45 }, () => deal("new"));
  renderColumn("new", cards, { count: 45, value_cents: 0, expected_cents: 0 });
  expect(screen.getAllByRole("link")).toHaveLength(20);
  expect(screen.getByLabelText("45 deals")).toBeInTheDocument();
  expect(screen.getByText("Loading more deals")).toBeInTheDocument();
});

test("when the end of a long column scrolls into view, the next batch appears", () => {
  const observers: Array<{ callback: IntersectionObserverCallback; disconnected: boolean }> = [];
  class FakeIntersectionObserver {
    private record: (typeof observers)[number];
    constructor(callback: IntersectionObserverCallback) {
      this.record = { callback, disconnected: false };
      observers.push(this.record);
    }
    observe() {}
    disconnect() {
      this.record.disconnected = true;
    }
  }
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
  function scrollEnd(isIntersecting: boolean) {
    const current = observers.filter((observer) => !observer.disconnected).at(-1);
    const entry = { isIntersecting } as IntersectionObserverEntry;
    act(() => current?.callback([entry], {} as IntersectionObserver));
  }

  const cards = Array.from({ length: 45 }, () => deal("new"));
  renderColumn("new", cards, { count: 45, value_cents: 0, expected_cents: 0 });
  scrollEnd(false);
  expect(screen.getAllByRole("link")).toHaveLength(20);
  scrollEnd(true);
  expect(screen.getAllByRole("link")).toHaveLength(40);
  scrollEnd(true);
  expect(screen.getAllByRole("link")).toHaveLength(45);
  expect(screen.queryByText("Loading more deals")).not.toBeInTheDocument();
  expect(observers.every((observer) => observer.disconnected)).toBe(true);
  vi.unstubAllGlobals();
});
