import { ArrowRightLeft, Mail, Phone, StickyNote, UserCheck, type LucideIcon } from "lucide-react";
import type { ActivityKind } from "../api/types";

export const ACTIVITY_ICONS: Record<ActivityKind, LucideIcon> = {
  call: Phone,
  email: Mail,
  note: StickyNote,
  stage_change: ArrowRightLeft,
  status_change: UserCheck,
};

export const ACTIVITY_LABELS: Record<ActivityKind, string> = {
  call: "Call",
  email: "Email",
  note: "Note",
  stage_change: "Stage change",
  status_change: "Status change",
};

/** Icon circle colors: call Sea Green, email Cerulean, note Marigold, system entries muted. */
export const ACTIVITY_TINTS: Record<ActivityKind, { background: string; color: string }> = {
  call: { background: "var(--tint-sea-green)", color: "var(--sea-green-ink)" },
  email: { background: "var(--tint-cerulean)", color: "var(--cerulean-ink)" },
  note: { background: "var(--tint-marigold)", color: "var(--marigold-ink)" },
  stage_change: { background: "var(--page)", color: "var(--ink-muted)" },
  status_change: { background: "var(--page)", color: "var(--ink-muted)" },
};
