# Spec: Contacts

Part of the [Accountable spec](../spec.md), which summarizes the product and lists where every ID and design decision lives.

## Record

A person we deal with, including leads and customers. A lead is a contact with the lead status, so there's no separate list of leads.

| Field | Type | Rules |
|---|---|---|
| name | text, up to 200 | Required |
| email | text, up to 254 | Optional. Must look like an email address |
| phone | text, up to 50 | Optional. Any format |
| job_title | text, up to 150 | Optional |
| organization_id | link to Organization | Optional. Set to null when the organization is deleted |
| status | `lead`, `qualified` or `customer` | Required. Defaults to `lead` |

## Business rules

| ID | Rule |
|---|---|
| RULE-11 | Deleting a contact deletes the contact's own activities. Deals where they were the main contact are kept, with no main contact. Activities on those deals stay with the deals. |

## Requirements

- **CON-1** Add, edit and delete contacts from the table. A new contact starts as a lead.
- **CON-2** Above the table, a filter chooses All, Leads, Qualified or Customers, each with its count. It works together with the search.
- **CON-3** A contact's page shows their details with a status badge, their organization as a link, the deals where they're the main contact (in the order in ORG-2), and their timeline (RULE-8). It has Edit, Delete and "Log activity" actions, and a "New deal" button that opens the deal form. Its details end with who added it and last changed it (WHO-1).
