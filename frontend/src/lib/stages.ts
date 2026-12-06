/** The six deal stages and three contact statuses, with labels, probabilities and colors. */

export type Stage = "new" | "qualified" | "proposal" | "negotiation" | "won" | "lost";
export type Status = "lead" | "qualified" | "customer";

export const STAGES: Stage[] = ["new", "qualified", "proposal", "negotiation", "won", "lost"];
export const OPEN_STAGES: Stage[] = ["new", "qualified", "proposal", "negotiation"];
export const CLOSED_STAGES: Stage[] = ["won", "lost"];

interface Colors {
  /** Solid fill, such as a column heading or a pipeline block. */
  fill: string;
  /** Text on the fill. */
  onFill: string;
  /** Text and small icons in this color on a panel. */
  ink: string;
  /** Badge background. */
  tint: string;
  /** Chart marks and dots. */
  mark: string;
}

/**
 * Whether a stage fill is light (Midnight text), dark (white text) or --strong, which is dark
 * in light mode and light in dark mode. Round buttons on the fill take a wash to match.
 */
export type FillTone = "light" | "dark" | "strong";

export interface StageInfo extends Colors {
  label: string;
  probability: number;
  open: boolean;
  fillTone: FillTone;
}

// Decision 2: the open stages take Sea Green, Marigold, Coral and Cerulean; Won is the
// strongest neutral and Lost Raspberry. Small white text sits on the -fill shades.
export const STAGE_INFO: Record<Stage, StageInfo> = {
  new: {
    label: "New",
    probability: 10,
    open: true,
    fillTone: "light",
    fill: "var(--sea-green)",
    onFill: "var(--midnight)",
    ink: "var(--sea-green-ink)",
    tint: "var(--tint-sea-green)",
    mark: "var(--sea-green-mark)",
  },
  qualified: {
    label: "Qualified",
    probability: 25,
    open: true,
    fillTone: "light",
    fill: "var(--marigold)",
    onFill: "var(--midnight)",
    ink: "var(--marigold-ink)",
    tint: "var(--tint-marigold)",
    mark: "var(--marigold-mark)",
  },
  proposal: {
    label: "Proposal",
    probability: 50,
    open: true,
    fillTone: "light",
    fill: "var(--coral)",
    onFill: "var(--midnight)",
    ink: "var(--coral-ink)",
    tint: "var(--tint-coral)",
    mark: "var(--coral-mark)",
  },
  negotiation: {
    label: "Negotiation",
    probability: 75,
    open: true,
    fillTone: "dark",
    fill: "var(--cerulean-fill)",
    onFill: "var(--white)",
    ink: "var(--cerulean-ink)",
    tint: "var(--tint-cerulean)",
    mark: "var(--cerulean)",
  },
  won: {
    label: "Won",
    probability: 100,
    open: false,
    fillTone: "strong",
    fill: "var(--strong)",
    onFill: "var(--on-strong)",
    ink: "var(--ink)",
    tint: "var(--tint-strong)",
    mark: "var(--strong)",
  },
  lost: {
    label: "Lost",
    probability: 0,
    open: false,
    fillTone: "dark",
    fill: "var(--raspberry-fill)",
    onFill: "var(--white)",
    ink: "var(--raspberry-ink)",
    tint: "var(--tint-raspberry)",
    mark: "var(--raspberry)",
  },
};

export interface StatusInfo extends Colors {
  label: string;
  plural: string;
}

// Lead Coral, Qualified Marigold, Customer Sea Green.
export const STATUSES: Status[] = ["lead", "qualified", "customer"];
export const STATUS_INFO: Record<Status, StatusInfo> = {
  lead: {
    label: "Lead",
    plural: "Leads",
    fill: "var(--coral)",
    onFill: "var(--midnight)",
    ink: "var(--coral-ink)",
    tint: "var(--tint-coral)",
    mark: "var(--coral-mark)",
  },
  qualified: {
    label: "Qualified",
    plural: "Qualified",
    fill: "var(--marigold)",
    onFill: "var(--midnight)",
    ink: "var(--marigold-ink)",
    tint: "var(--tint-marigold)",
    mark: "var(--marigold-mark)",
  },
  customer: {
    label: "Customer",
    plural: "Customers",
    fill: "var(--sea-green)",
    onFill: "var(--midnight)",
    ink: "var(--sea-green-ink)",
    tint: "var(--tint-sea-green)",
    mark: "var(--sea-green-mark)",
  },
};

export function isOpenStage(stage: Stage): boolean {
  return STAGE_INFO[stage].open;
}

export function stageLabel(stage: Stage): string {
  return STAGE_INFO[stage].label;
}
