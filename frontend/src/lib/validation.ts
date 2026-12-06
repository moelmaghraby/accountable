/**
 * Form validation. The messages are the ones in docs/plan.md (Phase 3), word for word the
 * same as backend/accountable/schemas.py.
 */

import { z } from "zod";
import { parseDollars } from "./money";
import { CLOSED_STAGES, STAGES, STATUSES, type Stage } from "./stages";

export const MESSAGES = {
  name: "Enter a name",
  email: "Enter an email address like name@company.com",
  website: "Enter a web address like company.com",
  value: "Enter a value of $0 or more",
  probability: "Enter a probability from 0 to 100",
  stage: "Choose a stage",
  status: "Choose a status",
  closeDate: "Enter the close date",
  description: "Enter a description",
  occurredAt: "Enter when it happened",
  kind: "Choose a type",
} as const;

export function tooLong(limit: number): string {
  return `Use ${limit.toLocaleString("en-US")} characters or fewer`;
}

// The same patterns as the backend: something@something.something with no spaces; and an
// optional http(s)://, dotted labels, a top-level part of two letters or more, optional path.
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/i;
export const WEBSITE_PATTERN =
  /^(https?:\/\/)?([a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(\/\S*)?$/i;

function requiredText(limit: number, message: string = MESSAGES.name) {
  return z.string().trim().min(1, message).max(limit, tooLong(limit));
}

function optionalText(limit: number, pattern?: RegExp, message?: string) {
  const text = z.string().trim().max(limit, tooLong(limit));
  if (!pattern) return text;
  return text.refine((value) => value === "" || pattern.test(value), message);
}

const linkId = z.number().int().positive().nullable();

export const organizationSchema = z.object({
  name: requiredText(200),
  website: optionalText(300, WEBSITE_PATTERN, MESSAGES.website),
  industry: optionalText(100),
  notes: optionalText(5000),
});
export type OrganizationValues = z.input<typeof organizationSchema>;

export const contactSchema = z.object({
  name: requiredText(200),
  email: optionalText(254, EMAIL_PATTERN, MESSAGES.email),
  phone: optionalText(50),
  job_title: optionalText(150),
  organization_id: linkId,
  status: z.enum(STATUSES as [string, ...string[]], { message: MESSAGES.status }),
});
export type ContactValues = z.input<typeof contactSchema>;

export const dealSchema = z
  .object({
    name: requiredText(200),
    organization_id: linkId,
    main_contact_id: linkId,
    stage: z.enum(STAGES as [string, ...string[]], { message: MESSAGES.stage }),
    value: z.string().refine((value) => parseDollars(value) !== null, MESSAGES.value),
    probability: z
      .string()
      .refine(
        (value) => /^\d{1,3}$/.test(value.trim()) && Number(value) <= 100,
        MESSAGES.probability,
      ),
    close_date: z.string(),
  })
  .superRefine((deal, ctx) => {
    if (CLOSED_STAGES.includes(deal.stage as Stage) && !deal.close_date) {
      ctx.addIssue({ code: "custom", path: ["close_date"], message: MESSAGES.closeDate });
    }
  });
export type DealValues = z.input<typeof dealSchema>;

export const activitySchema = z.object({
  kind: z.enum(["note", "call", "email"], { message: MESSAGES.kind }),
  description: requiredText(5000, MESSAGES.description),
  occurred_at: z.string().min(1, MESSAGES.occurredAt),
  follow_up_date: z.string(),
});
export type ActivityValues = z.input<typeof activitySchema>;
