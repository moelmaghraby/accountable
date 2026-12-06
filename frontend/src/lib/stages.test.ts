import { CLOSED_STAGES, isOpenStage, OPEN_STAGES, STAGES, stageLabel } from "./stages";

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
