/**
 * Business rules the screen needs, matching backend/accountable/rules.py exactly, so the
 * board's optimistic totals equal the saved ones to the cent.
 */

import { addDays, format } from "date-fns";
import type { Deal, Pipeline, Totals } from "../api/types";
import { parseDate } from "./dates";
import { CLOSED_STAGES, OPEN_STAGES, STAGE_INFO, type Stage } from "./stages";

export function usualProbability(stage: Stage): number {
  return STAGE_INFO[stage].probability;
}

/** RULE-7: open, with a close date before today. Dates are `YYYY-MM-DD`, so they compare as text. */
export function isLate(stage: Stage, closeDate: string | null, today: string): boolean {
  return STAGE_INFO[stage].open && closeDate !== null && closeDate < today;
}

export type FollowUpBucket = "overdue" | "upcoming" | null;

/** RULE-13: overdue before today; upcoming from today to 7 days from today, both included. */
export function followUpBucket(
  followUpDate: string | null,
  done: boolean,
  today: string,
): FollowUpBucket {
  if (followUpDate === null || done) return null;
  if (followUpDate < today) return "overdue";
  const lastDay = format(addDays(parseDate(today), 7), "yyyy-MM-dd");
  return followUpDate <= lastDay ? "upcoming" : null;
}

/** Expected revenue from the sum of value_cents × probability, rounded once (RULE-9). */
export function expectedFromSum(sum: number): number {
  return Math.floor((sum + 50) / 100);
}

/** RULE-9 for [value_cents, probability] pairs. */
export function expectedCents(deals: Iterable<readonly [number, number]>): number {
  let sum = 0;
  for (const [value, probability] of deals) sum += value * probability;
  return expectedFromSum(sum);
}

function totalsOf(cards: Deal[]): Totals {
  return {
    count: cards.length,
    value_cents: cards.reduce((sum, card) => sum + card.value_cents, 0),
    expected_cents: expectedCents(
      cards.map((card) => [card.value_cents, card.probability] as const),
    ),
  };
}

/** Column totals and overall totals (open deals only), as GET /api/pipeline returns them. */
export function boardTotals(board: Pipeline): Pipeline {
  const columns = board.columns.map((column) => ({ ...column, ...totalsOf(column.cards) }));
  const openCards = columns.filter((c) => OPEN_STAGES.includes(c.stage)).flatMap((c) => c.cards);
  return { ...board, columns, totals: totalsOf(openCards) };
}

/**
 * The board after a move, for the optimistic update (PIPE-2, PIPE-4): the card at its new
 * place, with the stage rules applied (RULE-2 to RULE-4) and the totals recalculated.
 */
export function applyMove(
  board: Pipeline,
  dealId: number,
  toStage: Stage,
  toIndex: number,
): Pipeline {
  const from = board.columns.find((column) => column.cards.some((card) => card.id === dealId));
  if (!from) return board;
  const card = from.cards.find((c) => c.id === dealId)!;

  let moved: Deal = card;
  if (card.stage !== toStage) {
    const closing = CLOSED_STAGES.includes(toStage);
    const probability = usualProbability(toStage);
    const closeDate = closing ? board.today : card.close_date;
    moved = {
      ...card,
      stage: toStage,
      probability,
      close_date: closeDate,
      closed_at: closing ? board.today : null,
      is_late: isLate(toStage, closeDate, board.today),
      expected_cents: expectedFromSum(card.value_cents * probability),
    };
  }

  const columns = board.columns.map((column) => {
    let cards = column.cards.filter((c) => c.id !== dealId);
    if (column.stage === toStage) {
      const index = Math.max(0, Math.min(toIndex, cards.length));
      cards = [...cards.slice(0, index), moved, ...cards.slice(index)];
    }
    return cards === column.cards ? column : { ...column, cards };
  });
  return boardTotals({ ...board, columns });
}
