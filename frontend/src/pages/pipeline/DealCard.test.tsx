import { DndContext } from "@dnd-kit/core";
import { SortableContext } from "@dnd-kit/sortable";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import type { Deal } from "../../api/types";
import { deal } from "../../test/factories";
import { renderWithProviders } from "../../test/render";
import { BoardActionsContext, DealCard } from "./DealCard";

function renderCard(card: Deal, moveTo = vi.fn()) {
  renderWithProviders(
    <BoardActionsContext.Provider value={{ moveTo, isDragging: () => false }}>
      <DndContext>
        <SortableContext id={card.stage} items={[card.id]}>
          <ul>
            <DealCard deal={card} />
          </ul>
        </SortableContext>
      </DndContext>
    </BoardActionsContext.Provider>,
  );
  return moveTo;
}

test("a card shows the name, organization, contact, value, probability and close date, and links to the deal", () => {
  const card = deal("proposal", {
    name: "Fleet upgrade",
    organization_name: "Halcyon Health",
    main_contact_name: "Ruth Varga",
    value_cents: 1_100_000,
    close_date: "2027-02-14",
  });
  renderCard(card);
  const link = screen.getByRole("link");
  expect(link).toHaveAttribute("href", `/deals/${card.id}`);
  for (const text of [
    "Fleet upgrade",
    "Halcyon Health",
    "Ruth Varga",
    "$11,000",
    "50%",
    "14 Feb 2027",
  ]) {
    expect(within(link).getByText(text)).toBeInTheDocument();
  }
  expect(within(link).queryByText("Late")).not.toBeInTheDocument();
});

test("a late card shows the Late badge and the close date marked late", () => {
  renderCard(deal("negotiation", { is_late: true, close_date: "2026-11-15" }));
  expect(screen.getByText("Late")).toBeInTheDocument();
  expect(screen.getByText("15 Nov 2026")).toHaveClass("late");
});

test("the Move to menu lists the other five stages and moves the card", async () => {
  const card = deal("qualified", { name: "Fleet upgrade" });
  const moveTo = renderCard(card);
  await userEvent.click(
    screen.getByRole("button", { name: "Move Fleet upgrade to another stage" }),
  );
  const items = await screen.findAllByRole("menuitem");
  expect(items.map((item) => item.textContent)).toEqual([
    "New",
    "Proposal",
    "Negotiation",
    "Won",
    "Lost",
  ]);
  await userEvent.click(screen.getByRole("menuitem", { name: "Won" }));
  expect(moveTo).toHaveBeenCalledWith(card, "won");
});

test("outside a board, a card still opens its deal, and Move to leaves it in place", async () => {
  const card = deal("new", { name: "Fleet upgrade" });
  // No sensors: dnd-kit's default pointer sensor would take the click as a drag.
  renderWithProviders(
    <DndContext sensors={[]}>
      <SortableContext id={card.stage} items={[card.id]}>
        <ul>
          <DealCard deal={card} />
        </ul>
      </SortableContext>
    </DndContext>,
  );
  await userEvent.click(
    screen.getByRole("button", { name: "Move Fleet upgrade to another stage" }),
  );
  await userEvent.click(await screen.findByRole("menuitem", { name: "Won" }));
  expect(screen.getByRole("link", { name: /Fleet upgrade/ })).toBeInTheDocument();

  await userEvent.click(screen.getByRole("link", { name: /Fleet upgrade/ }));
  expect(screen.getByTestId("location")).toHaveTextContent(`/deals/${card.id}`);
});
