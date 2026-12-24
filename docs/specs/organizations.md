# Spec: Organizations

Part of the [Accountable spec](../spec.md), which summarizes the product and lists where every ID and design decision lives.

## Record

A company we do business with. An organization has many contacts and many deals.

| Field | Type | Rules |
|---|---|---|
| name | text, up to 200 | Required |
| website | text, up to 300 | Optional. Must look like a web address, such as `northwind.com` or `https://northwind.com` |
| industry | text, up to 100 | Optional. Free text, with the industries already in use offered as suggestions |
| notes | text, up to 5,000 | Optional |

## Business rules

| ID | Rule |
|---|---|
| RULE-10 | Deleting an organization keeps its contacts and deals, with no organization. |

## Requirements

- **ORG-1** Add, edit and delete organizations from the table, with the form in [Forms](app.md#forms). Notes is a multi-line field, where Enter adds a new line.
- **ORG-2** An organization's page shows its details, its contacts (name, job title, status) and its deals (name, stage, value, close date), each linking to their pages. Deals are listed open first by close date (undated last), then closed deals newest first. It has Edit and Delete actions, "New contact" and "New deal" buttons that open the form with this organization filled in, and two figures: its open pipeline (the value of its open deals) and the value it has won, all time. Its details end with who added it and last changed it (WHO-1).
