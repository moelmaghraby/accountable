/** Types for every API response, matching backend/accountable/schemas.py. */

import type { Stage, Status } from "../lib/stages";

export type ActivityKind = "note" | "call" | "email" | "stage_change" | "status_change";
export type UserActivityKind = "note" | "call" | "email";

export interface Ref {
  id: number;
  name: string;
}

/** Who added or last changed a record: their id and the name shown for them (RULE-17). */
export interface PersonRef {
  id: string;
  name: string;
}

/** Who added a record and who last changed it. Both are null for the sample data (WHO-2). */
export interface Authored {
  created_at: string;
  updated_at: string;
  created_by: PersonRef | null;
  updated_by: PersonRef | null;
}

export interface Organization {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  created_by: PersonRef | null;
  updated_by: PersonRef | null;
}

export interface OrganizationListItem extends Organization {
  contact_count: number;
  open_deal_count: number;
  open_value_cents: number;
}

export interface ContactSummary {
  id: number;
  name: string;
  job_title: string | null;
  status: Status;
}

export interface DealSummary {
  id: number;
  name: string;
  stage: Stage;
  value_cents: number;
  probability: number;
  close_date: string | null;
  is_late: boolean;
}

export interface OrganizationDetail extends OrganizationListItem {
  won_value_cents: number;
  contacts: ContactSummary[];
  deals: DealSummary[];
}

export interface Contact {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: Status;
  created_at: string;
  updated_at: string;
  created_by: PersonRef | null;
  updated_by: PersonRef | null;
}

export interface ContactDetail extends Contact {
  organization: Ref | null;
  deals: DealSummary[];
}

export interface Deal {
  id: number;
  name: string;
  organization_id: number | null;
  organization_name: string | null;
  main_contact_id: number | null;
  main_contact_name: string | null;
  stage: Stage;
  value_cents: number;
  probability: number;
  expected_cents: number;
  close_date: string | null;
  closed_at: string | null;
  board_position: number;
  is_late: boolean;
  created_at: string;
  updated_at: string;
  created_by: PersonRef | null;
  updated_by: PersonRef | null;
}

export interface Activity {
  id: number;
  kind: ActivityKind;
  is_system: boolean;
  contact_id: number | null;
  deal_id: number | null;
  contact: Ref | null;
  deal: Ref | null;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  follow_up_done: boolean;
  created_at: string;
  updated_at: string;
  created_by: PersonRef | null;
  updated_by: PersonRef | null;
}

export interface Totals {
  count: number;
  value_cents: number;
  expected_cents: number;
}

export interface ColumnTotals extends Totals {
  stage: Stage;
}

export interface PipelineColumn extends ColumnTotals {
  cards: Deal[];
}

export interface Pipeline {
  today: string;
  totals: Totals;
  columns: PipelineColumn[];
}

export interface MoveResult {
  deal: Deal;
  totals: Totals;
  columns: ColumnTotals[];
}

export interface OrganizationImpact {
  contacts: number;
  deals: number;
}

export interface ContactImpact {
  activities: number;
  deals: number;
}

export interface DealImpact {
  activities: number;
}

export interface Headline {
  open_pipeline_cents: number;
  open_deal_count: number;
  expected_cents: number;
  expected_share: number | null;
  won_this_month_cents: number;
  won_this_month_count: number;
  won_last_month_cents: number;
  win_rate: number | null;
  won_count: number;
  lost_count: number;
}

export interface Month {
  month: string;
  revenue_cents: number;
  deals_won: number;
}

export interface FunnelRow {
  stage: Stage;
  value_cents: number;
  share: number | null;
}

export interface StageBlock {
  stage: Stage;
  value_cents: number;
  count: number;
  share: number | null;
  expected_cents: number;
}

export interface Dashboard {
  today: string;
  headline: Headline;
  months: Month[];
  funnel: FunnelRow[];
  pipeline_by_stage: StageBlock[];
  recent_activity: Activity[];
  follow_ups: { overdue: Activity[]; upcoming: Activity[] };
}
