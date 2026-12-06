import type { Active, ClientRect, Over } from "@dnd-kit/core";
import type { Stage } from "../../lib/stages";
import {
  cancelledText,
  createAnnouncements,
  droppedText,
  landing,
  overText,
  pickedUp,
  type CardData,
  type ColumnData,
} from "./announcements";

const noRect: ClientRect = { width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0 };

const acmeRenewal: CardData = { type: "card", name: "Acme renewal", stage: "qualified" };

function heldCard(card: CardData): Active {
  return { id: 7, data: { current: card }, rect: { current: { initial: null, translated: null } } };
}

function droppable(id: number | string, data: CardData | ColumnData): Over {
  return { id, rect: noRect, disabled: false, data: { current: data } };
}

const active = heldCard(acmeRenewal);

function overCard(containerId: Stage, index: number, items: number[]) {
  return droppable(items[index], {
    type: "card",
    name: "Other",
    stage: containerId,
    sortable: { containerId, index, items },
  });
}

test("the messages", () => {
  expect(pickedUp("Acme renewal")).toBe("Picked up Acme renewal.");
  expect(overText("Acme renewal", "proposal", 2, 5)).toBe(
    "Acme renewal is over Proposal, position 2 of 5.",
  );
  expect(droppedText("Acme renewal", "won", 1, 3)).toBe(
    "Acme renewal was dropped in Won, position 1 of 3.",
  );
  expect(cancelledText("Acme renewal", "qualified")).toBe(
    "Moving Acme renewal was cancelled. It's back in Qualified.",
  );
});

test("over a card in another column counts the held card in that column", () => {
  // Proposal has four cards; the held card would take the second place of five.
  expect(landing(active, overCard("proposal", 1, [1, 2, 3, 4]))).toEqual({
    stage: "proposal",
    position: 2,
    total: 5,
  });
});

test("over a card in its own column doesn't count it twice", () => {
  expect(landing(active, overCard("qualified", 2, [1, 7, 3, 4]))).toEqual({
    stage: "qualified",
    position: 3,
    total: 4,
  });
});

test("over an empty column it's position 1 of 1", () => {
  const column = droppable("column-lost", { type: "column", stage: "lost", ids: [] });
  expect(landing(active, column)).toEqual({ stage: "lost", position: 1, total: 1 });
});

test("the announcements dnd-kit reads", () => {
  const announcements = createAnnouncements();
  expect(announcements.onDragStart({ active })).toBe("Picked up Acme renewal.");
  expect(announcements.onDragOver({ active, over: overCard("proposal", 1, [1, 2, 3, 4]) })).toBe(
    "Acme renewal is over Proposal, position 2 of 5.",
  );
  expect(announcements.onDragEnd({ active, over: overCard("proposal", 0, [1, 2]) })).toBe(
    "Acme renewal was dropped in Proposal, position 1 of 3.",
  );
  expect(announcements.onDragEnd({ active, over: null })).toBe(
    "Moving Acme renewal was cancelled. It's back in Qualified.",
  );
  expect(announcements.onDragCancel({ active, over: null })).toBe(
    "Moving Acme renewal was cancelled. It's back in Qualified.",
  );
});

test("repeats of the current place aren't announced again", () => {
  const announcements = createAnnouncements();
  const held = heldCard({
    ...acmeRenewal,
    sortable: { containerId: "qualified", index: 0, items: [7, 8] },
  });
  expect(announcements.onDragStart({ active: held })).toBe("Picked up Acme renewal.");
  // dnd-kit reports the card over its own starting place straight away.
  expect(
    announcements.onDragOver({ active: held, over: overCard("qualified", 0, [7, 8]) }),
  ).toBeUndefined();
  expect(announcements.onDragOver({ active: held, over: overCard("proposal", 0, [1, 2]) })).toBe(
    "Acme renewal is over Proposal, position 1 of 3.",
  );
  // The same place again, once the column has opened its gap.
  expect(
    announcements.onDragOver({ active: held, over: overCard("proposal", 0, [7, 1, 2]) }),
  ).toBeUndefined();
});

test("over a column with cards, the held card would go last", () => {
  const column = droppable("column-won", { type: "column", stage: "won", ids: [1, 2] });
  expect(landing(active, column)).toEqual({ stage: "won", position: 3, total: 3 });
});

test("over nothing it can place, there's no landing", () => {
  const unknown: Over = {
    id: "elsewhere",
    rect: noRect,
    disabled: false,
    data: { current: undefined },
  };
  const unsorted = droppable(3, { type: "card", name: "Other", stage: "won" });
  expect(landing(active, null)).toBeNull();
  expect(landing(active, unknown)).toBeNull();
  expect(landing(active, unsorted)).toBeNull();
});

test("a card without its details is called the deal, and its cancel isn't announced", () => {
  const announcements = createAnnouncements();
  const bare: Active = {
    id: 7,
    data: { current: undefined },
    rect: { current: { initial: null, translated: null } },
  };
  expect(announcements.onDragStart({ active: bare })).toBe("Picked up The deal.");
  expect(announcements.onDragOver({ active: bare, over: overCard("won", 0, [1]) })).toBe(
    "The deal is over Won, position 1 of 2.",
  );
  expect(announcements.onDragEnd({ active: bare, over: null })).toBeUndefined();
  expect(announcements.onDragCancel({ active: bare, over: null })).toBeUndefined();
});
