import {
  activitySchema,
  contactSchema,
  dealSchema,
  MESSAGES,
  organizationSchema,
  tooLong,
} from "./validation";

function errors(result: {
  success: boolean;
  error?: { issues: { path: PropertyKey[]; message: string }[] };
}) {
  if (result.success) return {};
  return Object.fromEntries(
    result.error!.issues.map((issue) => [String(issue.path[0]), issue.message]),
  );
}

const org = { name: "Acme", website: "", industry: "", notes: "" };
const contact = {
  name: "Ana",
  email: "",
  phone: "",
  job_title: "",
  organization_id: null,
  status: "lead",
};
const deal = {
  name: "Deal",
  organization_id: null,
  main_contact_id: null,
  stage: "proposal",
  value: "12,500",
  probability: "50",
  close_date: "",
};
const activity = {
  kind: "call",
  description: "Called",
  occurred_at: "2026-12-02T10:00",
  follow_up_date: "",
};

test("every message matches the plan's table word for word", () => {
  expect(MESSAGES).toEqual({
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
  });
  expect(tooLong(200)).toBe("Use 200 characters or fewer");
  expect(tooLong(5000)).toBe("Use 5,000 characters or fewer");
});

test("organization", () => {
  expect(errors(organizationSchema.safeParse(org))).toEqual({});
  expect(errors(organizationSchema.safeParse({ ...org, name: "  " }))).toEqual({
    name: "Enter a name",
  });
  expect(errors(organizationSchema.safeParse({ ...org, website: "northwind" }))).toEqual({
    website: MESSAGES.website,
  });
  for (const good of ["northwind.com", "https://northwind.com/about", "NORTHWIND.CO.UK"]) {
    expect(organizationSchema.safeParse({ ...org, website: good }).success).toBe(true);
  }
  for (const bad of ["http://", "north wind.com"]) {
    expect(organizationSchema.safeParse({ ...org, website: bad }).success).toBe(false);
  }
  expect(errors(organizationSchema.safeParse({ ...org, name: "a".repeat(201) }))).toEqual({
    name: tooLong(200),
  });
  expect(errors(organizationSchema.safeParse({ ...org, notes: "a".repeat(5001) }))).toEqual({
    notes: tooLong(5000),
  });
});

test("contact", () => {
  expect(errors(contactSchema.safeParse(contact))).toEqual({});
  for (const bad of ["name@", "name company.com", "@company.com"]) {
    expect(errors(contactSchema.safeParse({ ...contact, email: bad }))).toEqual({
      email: MESSAGES.email,
    });
  }
  expect(contactSchema.safeParse({ ...contact, email: "name@company.com" }).success).toBe(true);
  expect(errors(contactSchema.safeParse({ ...contact, status: "vip" }))).toEqual({
    status: MESSAGES.status,
  });
});

test("deal", () => {
  expect(errors(dealSchema.safeParse(deal))).toEqual({});
  expect(errors(dealSchema.safeParse({ ...deal, value: "-5" }))).toEqual({ value: MESSAGES.value });
  expect(errors(dealSchema.safeParse({ ...deal, value: "" }))).toEqual({ value: MESSAGES.value });
  expect(errors(dealSchema.safeParse({ ...deal, probability: "101" }))).toEqual({
    probability: MESSAGES.probability,
  });
  expect(errors(dealSchema.safeParse({ ...deal, probability: "" }))).toEqual({
    probability: MESSAGES.probability,
  });
  expect(errors(dealSchema.safeParse({ ...deal, stage: "" }))).toEqual({ stage: MESSAGES.stage });
});

test("a Won or Lost deal requires a close date", () => {
  expect(errors(dealSchema.safeParse({ ...deal, stage: "won" }))).toEqual({
    close_date: MESSAGES.closeDate,
  });
  expect(errors(dealSchema.safeParse({ ...deal, stage: "lost" }))).toEqual({
    close_date: MESSAGES.closeDate,
  });
  expect(dealSchema.safeParse({ ...deal, stage: "won", close_date: "2026-12-02" }).success).toBe(
    true,
  );
});

test("activity", () => {
  expect(errors(activitySchema.safeParse(activity))).toEqual({});
  expect(errors(activitySchema.safeParse({ ...activity, description: " " }))).toEqual({
    description: MESSAGES.description,
  });
  expect(errors(activitySchema.safeParse({ ...activity, occurred_at: "" }))).toEqual({
    occurred_at: MESSAGES.occurredAt,
  });
});
