import type { Deal, Pipeline } from "../api/types";
import {
  applyMove,
  boardTotals,
  expectedCents,
  expectedFromSum,
  followUpBucket,
  isLate,
  usualProbability,
} from "./rules";
import { STAGES, type Stage } from "./stages";

const TODAY = "2026-12-02";

test("usual probabilities", () => {
  expect(STAGES.map(usualProbability)).toEqual([10, 25, 50, 75, 100, 0]);
});

test("isLate has the same boundaries as the backend", () => {
  expect(isLate("proposal", "2026-12-01", TODAY)).toBe(true);
  expect(isLate("proposal", TODAY, TODAY)).toBe(false);
  expect(isLate("won", "2026-11-01", TODAY)).toBe(false);
  expect(isLate("lost", "2026-11-01", TODAY)).toBe(false);
  expect(isLate("negotiation", null, TODAY)).toBe(false);
});

test("followUpBucket has the same boundaries as the backend", () => {
  expect(followUpBucket("2026-12-01", false, TODAY)).toBe("overdue");
  expect(followUpBucket(TODAY, false, TODAY)).toBe("upcoming");
  expect(followUpBucket("2026-12-09", false, TODAY)).toBe("upcoming");
  expect(followUpBucket("2026-12-10", false, TODAY)).toBeNull();
  expect(followUpBucket("2026-12-01", true, TODAY)).toBeNull();
  expect(followUpBucket(null, false, TODAY)).toBeNull();
  // Across a month end.
  expect(followUpBucket("2027-01-06", false, "2026-12-30")).toBe("upcoming");
});

// The same table is in backend/tests/test_rules.py, so both sides round alike.
const EXPECTED_EXAMPLES: [Array<[number, number]>, number][] = [
  [[], 0],
  [[[100, 50]], 50],
  [[[1, 50]], 1],
  [[[1, 49]], 0],
  [
    [
      [333, 33],
      [333, 33],
    ],
    220,
  ],
  [[[12345, 10]], 1235],
  [
    [
      [1250000, 25],
      [500000, 75],
    ],
    687500,
  ],
  [
    [
      [999, 75],
      [1001, 25],
    ],
    1000,
  ],
];

test.each(EXPECTED_EXAMPLES)("expectedCents(%j) is %i", (deals, expected) => {
  expect(expectedCents(deals)).toBe(expected);
  expect(expectedFromSum(deals.reduce((s, [v, p]) => s + v * p, 0))).toBe(expected);
});

let nextId = 1;
function deal(stage: Stage, value_cents: number, extra: Partial<Deal> = {}): Deal {
  const probability = usualProbability(stage);
  return {
    id: nextId++,
    name: `Deal ${nextId}`,
    organization_id: null,
    organization_name: null,
    main_contact_id: null,
    main_contact_name: null,
    stage,
    value_cents,
    probability,
    expected_cents: expectedFromSum(value_cents * probability),
    close_date: null,
    closed_at: null,
    board_position: 0,
    is_late: false,
    created_at: "",
    updated_at: "",
    created_by: null,
    updated_by: null,
    ...extra,
  };
}

function board(cards: Deal[]): Pipeline {
  return boardTotals({
    today: TODAY,
    totals: { count: 0, value_cents: 0, expected_cents: 0 },
    columns: STAGES.map((stage) => ({
      stage,
      count: 0,
      value_cents: 0,
      expected_cents: 0,
      cards: cards.filter((c) => c.stage === stage),
    })),
  });
}

function ids(b: Pipeline, stage: Stage) {
  return b.columns.find((c) => c.stage === stage)!.cards.map((c) => c.id);
}

function column(b: Pipeline, stage: Stage) {
  return b.columns.find((c) => c.stage === stage)!;
}

test("boardTotals counts open deals only overall", () => {
  const b = board([
    deal("new", 10000),
    deal("new", 33333),
    deal("proposal", 100001),
    deal("won", 999900),
  ]);
  expect(column(b, "new")).toMatchObject({ count: 2, value_cents: 43333, expected_cents: 4333 });
  expect(column(b, "won")).toMatchObject({ count: 1, expected_cents: 999900 });
  expect(b.totals).toEqual({ count: 3, value_cents: 143334, expected_cents: 54334 });
});

describe("applyMove", () => {
  test("reorders within a column", () => {
    const [a, b2, c] = [deal("proposal", 100), deal("proposal", 200), deal("proposal", 300)];
    const after = applyMove(board([a, b2, c]), c.id, "proposal", 0);
    expect(ids(after, "proposal")).toEqual([c.id, a.id, b2.id]);
    expect(column(after, "proposal").cards[0].probability).toBe(50);
  });

  test("moves between columns and recalculates totals", () => {
    const q = deal("qualified", 1000000, { probability: 40 });
    const p = deal("proposal", 500000);
    const before = board([q, p]);
    const after = applyMove(before, q.id, "proposal", 1);
    expect(ids(after, "qualified")).toEqual([]);
    expect(ids(after, "proposal")).toEqual([p.id, q.id]);
    const movedCard = column(after, "proposal").cards[1];
    expect(movedCard.probability).toBe(50);
    expect(movedCard.expected_cents).toBe(500000);
    expect(column(after, "qualified")).toMatchObject({
      count: 0,
      value_cents: 0,
      expected_cents: 0,
    });
    expect(column(after, "proposal")).toMatchObject({
      count: 2,
      value_cents: 1500000,
      expected_cents: 750000,
    });
    expect(before.totals.expected_cents).toBe(650000);
    expect(after.totals.expected_cents).toBe(750000);
  });

  test("inserts into an empty column and clamps the index", () => {
    const n = deal("new", 100);
    const after = applyMove(board([n]), n.id, "negotiation", 5);
    expect(ids(after, "negotiation")).toEqual([n.id]);
  });

  test("moving into Won sets probability 100, the close date to today and late to false", () => {
    const late = deal("negotiation", 100000, { close_date: "2026-11-01", is_late: true });
    const after = applyMove(board([late]), late.id, "won", 0);
    const won = column(after, "won").cards[0];
    expect(won).toMatchObject({
      stage: "won",
      probability: 100,
      close_date: TODAY,
      closed_at: TODAY,
      is_late: false,
    });
    expect(after.totals).toEqual({ count: 0, value_cents: 0, expected_cents: 0 });
  });

  test("moving out of Won keeps the close date and recalculates late", () => {
    const won = deal("won", 100000, { close_date: "2026-11-20", closed_at: "2026-11-20" });
    const after = applyMove(board([won]), won.id, "negotiation", 0);
    const reopened = column(after, "negotiation").cards[0];
    expect(reopened).toMatchObject({
      probability: 75,
      close_date: "2026-11-20",
      closed_at: null,
      is_late: true,
    });
    expect(after.totals).toEqual({ count: 1, value_cents: 100000, expected_cents: 75000 });
  });

  test("an unknown deal changes nothing", () => {
    const b = board([deal("new", 1)]);
    expect(applyMove(b, 9999, "won", 0)).toBe(b);
  });
});
