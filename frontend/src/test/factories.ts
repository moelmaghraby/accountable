import type { Activity, Contact, Deal, Pipeline } from "../api/types";
import { boardTotals, expectedFromSum, usualProbability } from "../lib/rules";
import { STAGES, type Stage } from "../lib/stages";

let id = 1000;

/** Two people, for who added or changed a record (WHO-1). Records have no one by default, like the sample data. */
export const MARIA = { id: "user-maria", name: "Maria Lopez" };
export const SAM = { id: "user-sam", name: "Sam Lee" };

export function activity(extra: Partial<Activity> = {}): Activity {
  id += 1;
  return {
    id,
    kind: "call",
    is_system: false,
    contact_id: 1,
    deal_id: null,
    contact: { id: 1, name: "Maria Lopez" },
    deal: null,
    description: `Activity ${id}`,
    occurred_at: "2026-12-01T10:00:00+00:00",
    follow_up_date: null,
    follow_up_done: false,
    created_at: "2026-12-01T10:00:00+00:00",
    updated_at: "2026-12-01T10:00:00+00:00",
    created_by: null,
    updated_by: null,
    ...extra,
  };
}

export function contact(extra: Partial<Contact> = {}): Contact {
  id += 1;
  return {
    id,
    name: `Contact ${id}`,
    email: null,
    phone: null,
    job_title: null,
    organization_id: null,
    organization_name: null,
    status: "lead",
    created_at: "2026-12-03T10:00:00+00:00",
    updated_at: "2026-12-03T10:00:00+00:00",
    created_by: null,
    updated_by: null,
    ...extra,
  };
}

export function deal(stage: Stage = "new", extra: Partial<Deal> = {}): Deal {
  id += 1;
  const probability = extra.probability ?? usualProbability(stage);
  const value = extra.value_cents ?? 1_000_000;
  return {
    id,
    name: `Deal ${id}`,
    organization_id: null,
    organization_name: null,
    main_contact_id: null,
    main_contact_name: null,
    stage,
    value_cents: value,
    probability,
    expected_cents: expectedFromSum(value * probability),
    close_date: null,
    closed_at: null,
    board_position: 0,
    is_late: false,
    created_at: "2026-12-03T10:00:00+00:00",
    updated_at: "2026-12-03T10:00:00+00:00",
    created_by: null,
    updated_by: null,
    ...extra,
  };
}

/** A board with each card in its stage's column, in the order given, and the API's totals. */
export function pipeline(cards: Deal[], today = "2026-12-06"): Pipeline {
  const empty = { count: 0, value_cents: 0, expected_cents: 0 };
  const columns = STAGES.map((stage) => ({
    stage,
    ...empty,
    cards: cards.filter((card) => card.stage === stage),
  }));
  return boardTotals({ today, totals: empty, columns });
}
