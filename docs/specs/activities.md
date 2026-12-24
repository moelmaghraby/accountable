# Spec: Activities

Part of the [Accountable spec](../spec.md), which summarizes the product and lists where every ID and design decision lives.

## Record

Something that happened, or needs to happen, with a contact or deal.

| Field | Type | Rules |
|---|---|---|
| kind | `note`, `call`, `email`, `stage_change`, `status_change` | The first three are logged by the user. The last two are written by the backend |
| contact_id | link to Contact | Exactly one of `contact_id` and `deal_id` is set |
| deal_id | link to Deal | |
| description | text, up to 5,000 | Required for user activities. For system entries, the generated text |
| occurred_at | date and time | Required. Defaults to now |
| follow_up_date | date | Optional. User activities only |
| follow_up_done | true or false | Defaults to false. Only meaningful with a follow-up date |

System entries (`stage_change`, `status_change`) can't be edited or deleted on their own. They go when their deal or contact is deleted. Each is recorded against the person whose change wrote it (RULE-17).

## Business rules

| ID | Rule |
|---|---|
| RULE-8 | A contact's timeline shows the contact's own activities, plus every activity on deals where they're currently the main contact; when the main contact changes, those entries move to the new contact. A deal's timeline shows its own activities. Both are newest first by `occurred_at`, then by `id`, newest first. |
| RULE-13 | A follow-up is overdue when it's not done and its date is before today. It's upcoming when it's not done and due between today and 7 days from today, both included. |

## Requirements

- **ACT-1** "Log activity" on a contact or deal opens the activity form: type (note, call or email), description, when it happened (defaulting to now), and an optional follow-up date.
- **ACT-2** Timeline entries show an icon for the type, the description, who added it (WHO-1), the date and time, and the follow-up date if there is one, with a "Done" checkbox. Entries from a deal shown on a contact's timeline name the deal, with a link. System entries are shown more quietly, with no actions. A timeline that can't load says so, with Try again.
- **ACT-3** User activities can be edited and deleted from their timeline entry. Deleting asks first.
- **ACT-4** Ticking "Done" on a follow-up, on a timeline or the dashboard, saves straight away and takes it off the dashboard's list. Unticking brings it back.
