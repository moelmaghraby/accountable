import {
  CLOSED_STAGES,
  isOpenStage,
  OPEN_STAGES,
  STAGE_INFO,
  STAGES,
  stageLabel,
  STATUS_INFO,
  STATUSES,
} from "./stages";

test("the four open stages are open and Won and Lost are closed", () => {
  expect(STAGES.filter(isOpenStage)).toEqual(OPEN_STAGES);
  expect(CLOSED_STAGES.some(isOpenStage)).toBe(false);
});

test("each stage has its label", () => {
  expect(STAGES.map(stageLabel)).toEqual([
    "New",
    "Qualified",
    "Proposal",
    "Negotiation",
    "Won",
    "Lost",
  ]);
});

const ALL_COLORS = [
  ...STAGES.map((stage) => STAGE_INFO[stage]),
  ...STATUSES.map((status) => STATUS_INFO[status]),
];

test("every fill that carries white text is a -fill token, never an -ink one", () => {
  const whiteText = ALL_COLORS.filter((info) => info.onFill === "var(--white)");
  expect(whiteText.map((info) => info.label)).toEqual(["Negotiation", "Lost"]);
  for (const info of whiteText) expect(info.fill).toMatch(/^var\(--[a-z]+-fill\)$/);
  for (const info of ALL_COLORS) expect(info.fill).not.toMatch(/-ink\)$/);
});

test("Sea Green, Marigold and Coral fills carry Midnight, not the mode's ink", () => {
  const brightFills = ["var(--sea-green)", "var(--marigold)", "var(--coral)"];
  const bright = ALL_COLORS.filter((info) => brightFills.includes(info.fill));
  expect(bright).toHaveLength(6);
  for (const info of bright) expect(info.onFill).toBe("var(--midnight)");
});

test("Won is the strongest neutral, with its own text, tint and mark", () => {
  expect(STAGE_INFO.won).toMatchObject({
    fill: "var(--strong)",
    onFill: "var(--on-strong)",
    tint: "var(--tint-strong)",
    mark: "var(--strong)",
    fillTone: "strong",
  });
});
