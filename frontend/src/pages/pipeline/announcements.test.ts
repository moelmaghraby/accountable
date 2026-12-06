import { cancelledText, createAnnouncements, droppedText, landing, overText, pickedUp } from "./announcements";

const active = { id: 7, data: { current: { type: "card", name: "Acme renewal", stage: "qualified" } } } as any;

function overCard(containerId: string, index: number, items: number[]) {
  return { id: items[index], data: { current: { type: "card", name: "Other", stage: containerId, sortable: { containerId, index, items } } } } as any;
}

test("the messages", () => {
  expect(pickedUp("Acme renewal")).toBe("Picked up Acme renewal.");
  expect(overText("Acme renewal", "proposal", 2, 5)).toBe("Acme renewal is over Proposal, position 2 of 5.");
  expect(droppedText("Acme renewal", "won", 1, 3)).toBe("Acme renewal was dropped in Won, position 1 of 3.");
  expect(cancelledText("Acme renewal", "qualified")).toBe("Moving Acme renewal was cancelled. It's back in Qualified.");
});

test("over a card in another column counts the held card in that column", () => {
  // Proposal has four cards; the held card would take the second place of five.
  expect(landing(active, overCard("proposal", 1, [1, 2, 3, 4]))).toEqual({ stage: "proposal", position: 2, total: 5 });
});

test("over a card in its own column doesn't count it twice", () => {
  expect(landing(active, overCard("qualified", 2, [1, 7, 3, 4]))).toEqual({ stage: "qualified", position: 3, total: 4 });
});

test("over an empty column it's position 1 of 1", () => {
  const column = { id: "column-lost", data: { current: { type: "column", stage: "lost", ids: [] } } } as any;
  expect(landing(active, column)).toEqual({ stage: "lost", position: 1, total: 1 });
});

test("the announcements dnd-kit reads", () => {
  const announcements = createAnnouncements();
  expect(announcements.onDragStart({ active })).toBe("Picked up Acme renewal.");
  expect(announcements.onDragOver({ active, over: overCard("proposal", 1, [1, 2, 3, 4]) })).toBe(
    "Acme renewal is over Proposal, position 2 of 5.",
  );
  expect(announcements.onDragEnd({ active, over: overCard("proposal", 0, [1, 2]) } as any)).toBe(
    "Acme renewal was dropped in Proposal, position 1 of 3.",
  );
  expect(announcements.onDragEnd({ active, over: null } as any)).toBe(
    "Moving Acme renewal was cancelled. It's back in Qualified.",
  );
  expect(announcements.onDragCancel({ active, over: null })).toBe(
    "Moving Acme renewal was cancelled. It's back in Qualified.",
  );
});

test("repeats of the current place aren't announced again", () => {
  const announcements = createAnnouncements();
  const held = { ...active, data: { current: { ...active.data.current, sortable: { containerId: "qualified", index: 0, items: [7, 8] } } } };
  expect(announcements.onDragStart({ active: held })).toBe("Picked up Acme renewal.");
  // dnd-kit reports the card over its own starting place straight away.
  expect(announcements.onDragOver({ active: held, over: overCard("qualified", 0, [7, 8]) })).toBeUndefined();
  expect(announcements.onDragOver({ active: held, over: overCard("proposal", 0, [1, 2]) })).toBe(
    "Acme renewal is over Proposal, position 1 of 3.",
  );
  // The same place again, once the column has opened its gap.
  expect(announcements.onDragOver({ active: held, over: overCard("proposal", 0, [7, 1, 2]) })).toBeUndefined();
});
