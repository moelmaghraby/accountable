import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Deal } from "../../api/types";
import type { Stage } from "../../lib/stages";
import { deal } from "../../test/factories";
import { useColumnCards } from "./useColumnCards";

const emptyOrder = (): Record<Stage, number[]> => ({
  new: [],
  qualified: [],
  proposal: [],
  negotiation: [],
  won: [],
  lost: [],
});

const byId = (deals: Deal[]) => new Map(deals.map((d) => [d.id, d]));

describe("useColumnCards", () => {
  const first = deal("new");
  const second = deal("new");
  const third = deal("won");

  it("lists each column's cards in board order", () => {
    const order = { ...emptyOrder(), new: [second.id, first.id], won: [third.id] };
    const { result } = renderHook(() => useColumnCards(order, byId([first, second, third])));
    expect(result.current.new).toEqual([second, first]);
    expect(result.current.won).toEqual([third]);
    expect(result.current.lost).toEqual([]);
  });

  it("keeps an unchanged column's list when another column changes on a new board", () => {
    const before = { ...emptyOrder(), new: [first.id, second.id], won: [third.id] };
    const { result, rerender } = renderHook(({ order, cards }) => useColumnCards(order, cards), {
      initialProps: { order: before, cards: byId([first, second, third]) },
    });
    const untouched = result.current.new;
    const movedWon = result.current.won;

    const after = { ...before, won: [], lost: [third.id] };
    rerender({ order: after, cards: byId([first, second, third]) });

    expect(result.current.new).toBe(untouched);
    expect(result.current.won).not.toBe(movedWon);
    expect(result.current.won).toEqual([]);
    expect(result.current.lost).toEqual([third]);
  });

  it("gives a column a new list when one of its cards is updated", () => {
    const order = { ...emptyOrder(), new: [first.id, second.id] };
    const { result, rerender } = renderHook(({ cards }) => useColumnCards(order, cards), {
      initialProps: { cards: byId([first, second]) },
    });
    const original = result.current.new;

    const renamed = { ...second, name: "Renamed" };
    rerender({ cards: byId([first, renamed]) });

    expect(result.current.new).not.toBe(original);
    expect(result.current.new).toEqual([first, renamed]);
  });
});
