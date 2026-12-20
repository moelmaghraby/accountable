# Spec: Accountable

This spec describes Accountable as it stands today: what it's for, how it behaves and how it looks. It's the one description of the product. Every change updates it in the same branch, so it always matches the code.

This file is the summary: the product, its records, and an index of the areas. The detail of each area, such as its records, rules, requirements and design decisions, is in its own file in [`docs/specs/`](specs/).

Requirements and rules have IDs (such as `DEAL-4` and `RULE-14`) so plans, tests, code and reviews can point at them. Points that needed a choice are explained in [Design decisions](#design-decisions), numbered across the whole spec.

## 1. Product

### The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

### What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials really well. It holds organizations, contacts, deals and activities, shows the pipeline as a board and opens on a dashboard of how sales are going. It should feel sharp, modern and professional, and be a pleasure to use.

Names and structure leave room for more sections later, such as quotes and invoices.

### Who uses it

- One salesperson, using Accountable on their own computer every day. The rest of the sales team joins later.
- No other systems are involved yet.

### What it has

The five sections, the four kinds of record, the business rules, sample data, keyboard use, light and dark modes on a laptop or desktop screen.

### What it doesn't have

Sign-in, user accounts or several users sharing the same data; a record of who did what; access from anywhere but the computer it runs on; following the device's own dark mode setting; phone layouts; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing stages or their probabilities; import or export; reasons for losing a deal.

## Records and rules

Accountable holds four kinds of record: organizations, contacts, deals and activities. Each one's fields are in its area's file.

All four records have an `id` (integer), `created_at` and `updated_at` (timestamps, set by the backend). Text fields are trimmed; an empty optional field is stored as null.

Business rules (RULE-1 to RULE-15) are in the file of the area they belong to. The backend enforces every rule, so the result is the same whichever screen made the change.

## Areas

| Area | File | What it covers | IDs |
|---|---|---|---|
| Across the app | [`specs/app.md`](specs/app.md) | The top bar and addresses, saving, light and dark mode, tables, deleting, forms, empty states, keyboard and accessibility, speed, and how money is shown | APP-1 to APP-4, MODE-1 to MODE-4, TABLE-1 to TABLE-6, DEL-1, DEL-2, FORM-1 to FORM-4, EMPTY-1, A11Y-1 to A11Y-4, PERF-1, RULE-15; decisions 6, 12, 17 |
| Organizations | [`specs/organizations.md`](specs/organizations.md) | The organization record, what deleting one keeps, and its table and page | RULE-10, ORG-1, ORG-2 |
| Contacts | [`specs/contacts.md`](specs/contacts.md) | The contact record, what deleting one removes, the status filter and the contact's page | RULE-11, CON-1 to CON-3 |
| Deals | [`specs/deals.md`](specs/deals.md) | The deal record, stages and probabilities, winning, losing and reopening, late deals, expected revenue, deleting, and the table, form and page | RULE-1 to RULE-7, RULE-9, RULE-12, DEAL-1 to DEAL-5; decisions 4, 5 |
| Pipeline | [`specs/pipeline.md`](specs/pipeline.md) | The board: columns, totals, cards, moving cards by drag, keyboard or menu, and board order | RULE-14, PIPE-1 to PIPE-6; decision 11 |
| Activities | [`specs/activities.md`](specs/activities.md) | The activity record, system entries, timelines and follow-ups | RULE-8, RULE-13, ACT-1 to ACT-4 |
| Dashboard | [`specs/dashboard.md`](specs/dashboard.md) | Headline figures, the monthly charts, the funnel, the pipeline visual, recent activity and follow-ups | DASH-1 to DASH-8; decision 3 |
| Sample data and setup | [`specs/setup.md`](specs/setup.md) | The sample data and reset, and installing and running the app | SEED-1 to SEED-5, RUN-1 to RUN-4 |
| Architecture | [`specs/architecture.md`](specs/architecture.md) | How it's built: repo layout, backend, API, frontend, commands and testing | decision 7 |
| Visual design | [`specs/visual-design.md`](specs/visual-design.md) | The look in both modes: color, type, shape, focus, components, layouts and tone | decisions 1, 2, 8, 9, 10, 13, 14, 15, 16, 18, 19 |

## Design decisions

Points that needed a choice, with the reason for each. The area files already follow them. Each decision keeps its number and lives in the file of the area it shapes:

| No. | Decision | File |
|---|---|---|
| 1 | Brand colors and WCAG AA | [`specs/visual-design.md`](specs/visual-design.md) |
| 2 | Six stages, five brand colors | [`specs/visual-design.md`](specs/visual-design.md) |
| 3 | What the funnel measures | [`specs/dashboard.md`](specs/dashboard.md) |
| 4 | Reopening keeps the close date | [`specs/deals.md`](specs/deals.md) |
| 5 | Any status change goes in the timeline | [`specs/deals.md`](specs/deals.md) |
| 6 | Tables page their rows | [`specs/app.md`](specs/app.md) |
| 7 | "Today" is the computer's local date | [`specs/architecture.md`](specs/architecture.md) |
| 8 | The look is "Midnight hero" | [`specs/visual-design.md`](specs/visual-design.md) |
| 9 | Board columns share the width | [`specs/visual-design.md`](specs/visual-design.md) |
| 10 | Tints are 8%, not 15% | [`specs/visual-design.md`](specs/visual-design.md) |
| 11 | Board positions count visible cards | [`specs/pipeline.md`](specs/pipeline.md) |
| 12 | No server-side search, sort or paging yet | [`specs/app.md`](specs/app.md) |
| 13 | Dark mode keeps the Midnight panel | [`specs/visual-design.md`](specs/visual-design.md) |
| 14 | A raised surface for things that float | [`specs/visual-design.md`](specs/visual-design.md) |
| 15 | Separate shades for text and for white-text fills | [`specs/visual-design.md`](specs/visual-design.md) |
| 16 | Won and selected states use the strongest neutral | [`specs/visual-design.md`](specs/visual-design.md) |
| 17 | The mode is kept in the browser | [`specs/app.md`](specs/app.md) |
| 18 | Light-mode messages keep Sonner's colors | [`specs/visual-design.md`](specs/visual-design.md) |
| 19 | A ring inside a solid fill takes the fill's text color | [`specs/visual-design.md`](specs/visual-design.md) |
