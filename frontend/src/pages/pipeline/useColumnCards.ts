import { useState } from "react";
import type { Deal } from "../../api/types";
import { STAGES, type Stage } from "../../lib/stages";

type ColumnCards = Record<Stage, Deal[]>;

function sameCards(a: Deal[], b: Deal[]) {
  return a.length === b.length && a.every((card, i) => card === b[i]);
}

function buildColumnCards(
  order: Record<Stage, number[]>,
  cardsById: Map<number, Deal>,
  previous: ColumnCards | null,
): ColumnCards {
  const entries = STAGES.map((stage) => {
    const cards = order[stage]
      .map((id) => cardsById.get(id))
      .filter((card): card is Deal => card !== undefined);
    const kept = previous && sameCards(previous[stage], cards) ? previous[stage] : cards;
    return [stage, kept] as const;
  });
  return Object.fromEntries(entries) as ColumnCards;
}

/**
 * Each column's cards, in board order. A column's list keeps its identity while its cards
 * are the same, even across a new board after another column's move, so an unchanged column
 * doesn't re-render.
 */
export function useColumnCards(
  order: Record<Stage, number[]>,
  cardsById: Map<number, Deal>,
): ColumnCards {
  const [built, setBuilt] = useState(() => ({
    order,
    cardsById,
    columns: buildColumnCards(order, cardsById, null),
  }));
  if (built.order === order && built.cardsById === cardsById) return built.columns;
  // Storing the result during render is React's pattern for deriving from the previous render.
  const next = { order, cardsById, columns: buildColumnCards(order, cardsById, built.columns) };
  setBuilt(next);
  return next.columns;
}
