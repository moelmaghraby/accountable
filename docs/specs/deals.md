# Spec: Deals

Part of the [Accountable spec](../spec.md), which summarizes the product and lists where every ID and design decision lives.

## Record

A potential sale.

| Field | Type | Rules |
|---|---|---|
| name | text, up to 200 | Required |
| organization_id | link to Organization | Optional. Set to null when the organization is deleted |
| main_contact_id | link to Contact | Optional. Set to null when the contact is deleted |
| stage | `new`, `qualified`, `proposal`, `negotiation`, `won`, `lost` | Required |
| value_cents | whole number of US cents, 0 or more | Required. Entered and shown in dollars |
| probability | whole number, 0 to 100 | Set from the stage. Can be changed by hand |
| close_date | date | The expected close date while open, and the actual one once won or lost. Optional while open; required when Won or Lost |
| closed_at | date | Set by the backend to the close date when the deal is won or lost, and cleared when it reopens. Used for the 90-day board window and the monthly charts |
| board_position | whole number | The card's place within its stage column, 0 at the top |

## Business rules

| ID | Rule |
|---|---|
| RULE-1 | Each stage's usual probability: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%. A new deal takes its stage's probability unless one is given. |
| RULE-2 | When a deal's stage changes, by drag, keyboard or form, its probability becomes the new stage's usual probability, even if it was set by hand. A probability changed by hand without a stage change is kept. If the same save changes both the stage and the probability, the probability given is kept. |
| RULE-3 | Moving a deal to Won or Lost sets `close_date` and `closed_at` to today, unless the same save gives a close date. The close date can be edited afterwards, and `closed_at` follows it. A Won or Lost deal must have a close date. |
| RULE-4 | A Won or Lost deal can move to any open stage. It takes that stage's probability, `closed_at` is cleared and `close_date` is kept (decision 4). |
| RULE-5 | Every change of stage writes a `stage_change` activity on the deal: "Moved from Proposal to Negotiation". A change of place within the same column writes nothing, and neither does creating a deal. |
| RULE-6 | When a deal moves to Won, or is created as Won, and its main contact's status isn't `customer`, the contact's status becomes `customer` and a `status_change` activity is written on the contact: "Status changed from Qualified to Customer". Reopening the deal leaves the status alone. Any other change of status, such as one made in the edit form, writes the same kind of entry (decision 5). |
| RULE-7 | A deal is late when its stage is open (not Won or Lost) and its close date is before today. A deal with no close date is never late. |
| RULE-9 | Expected revenue of a set of deals is the sum of value × probability, rounded once at the end: `(sum of value_cents × probability + 50) // 100`. The frontend uses the same formula, so totals on the board match the saved ones to the cent. Open pipeline figures include open deals only. |
| RULE-12 | Deleting a deal deletes its activities, including its stage changes. |

## Requirements

- **DEAL-1** Add, edit and delete deals from the table.
- **DEAL-2** Late deals (RULE-7) show a "Late" badge beside the close date, in the table and on the deal's page.
- **DEAL-3** A deal's page shows its name, stage, value, probability, expected revenue, close date, organization and main contact (as links), and its timeline. It has Edit, Delete and "Log activity" actions, and a stage control that moves the deal to any stage, with the same results as a move on the board. Its details end with who added it and last changed it (WHO-1).
- **DEAL-4** In the deal form, choosing a stage fills in that stage's probability, which can then be changed. When the stage changes, the form saves the probability and close date it shows. Choosing an organization lists its contacts first in the main contact field. The close date is required when the stage is Won or Lost.
- **DEAL-5** The Deals table takes a stage filter from the address (`/deals?stage=won`), shown above the table as a removable chip ("Stage: Won ×").

## Design decisions

**4. Reopening keeps the close date.** A deal reopened after closing keeps the date it closed. That date is usually in the past, so the deal shows as late until the close date is edited, which prompts the salesperson to set a new expected date.

**5. Any status change goes in the timeline.** Every change of a contact's status writes a timeline entry, whether winning a deal made it or it was made by hand in the edit form, so the timeline stays complete. Likewise, a stage change made in the deal form records a "Moved from" entry, just as a drag on the board does.
