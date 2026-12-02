# Spec: the Accountable MVP

This spec turns `docs/intent.md` into requirements and a design that can be built and tested. The intent says what and why; this file says exactly how the product behaves and looks. Where the two disagree, the intent wins and this file gets fixed.

Requirements have IDs (such as `DEAL-4`) so the plan, tests and reviews can point at them. Each one traces to a numbered success criterion in the intent, shown as **[SC n]**.

## Design decisions

Points the intent didn't settle, or where the brand and the intent pulled against each other. Each was raised as a concern when this spec was written and agreed as stated here. The sections below already follow them.

1. **Brand colors and WCAG AA.** White text on Cerulean is 3.96:1 and white on Raspberry is 3.62:1, below the 4.5:1 that normal-size text needs. Sea Green, Marigold and Coral on white are 1.6 to 2.4:1, too faint even for chart lines and icons, which need 3:1. So the brand colors are used for fills and large shapes, and the darker shades in [Color](#color) are used for any text, small icons, chart lines and small white-text badges. The colors still read as the brand.
2. **Six stages, five brand colors.** The brand gives a color order for up to five things side by side. The four open stages take Sea Green, Marigold, Coral and Cerulean in that order. Won uses Midnight, as the finished state, and Lost uses Raspberry. Sea Green then means "New", not "won", so the revenue charts use Midnight and Sea Green for won money, never the stage colors.
3. **What the funnel measures.** For each stage, the total value of the open deals at that stage or later, plus the deals won in the last 12 months. Lost deals are left out, because the app doesn't record how far they got.
4. **Reopening keeps the close date.** A deal reopened after closing keeps the date it closed. That date is usually in the past, so the deal shows as late until the close date is edited, which prompts the salesperson to set a new expected date.
5. **Any status change goes in the timeline.** Every change of a contact's status writes a timeline entry, whether winning a deal made it or it was made by hand in the edit form, so the timeline stays complete. Likewise, a stage change made in the deal form records a "Moved from" entry, just as a drag on the board does.
6. **Tables page their rows.** To stay quick with 1,000 deals, tables show 25 rows a page, with a choice of 25, 50 or 100, rather than one long scrolling list. Searching and sorting still cover every row.
7. **"Today" is the computer's local date.** Late deals, follow-ups, the 90-day window on Won and Lost, and the 12-month charts all use the local date of the computer running Accountable. The backend reads the date through one function, so tests can set it.
8. **The look is "Midnight hero".** Three mockups of the dashboard and pipeline were made from this spec: Airy (calm and spacious), Midnight hero (a dark panel leads each screen) and Bento ledger (dense and figure-led). Midnight hero was chosen because it looked the best of the three. Section 6 describes it in full.
9. **Board columns share the width.** Six 280px columns don't fit on a 1440px screen, so the six columns share the content width equally, about 216px each at 1440px.

## 1. Product summary

Accountable is a sales CRM for one salesperson, running on their own computer. It holds organizations, contacts, deals and activities, shows the pipeline as a board and opens on a dashboard of how sales are going. It's the first part of a larger business system, so names and structure should leave room for more sections later, such as quotes and invoices.

**In the MVP:** the five sections, the four kinds of record, the business rules, sample data, keyboard use, light mode on a laptop or desktop screen.

**Not in the MVP:** sign-in or several users, dark mode, phone layouts, AI features, email, calendar or phone integrations, currencies other than US dollars, reports beyond the dashboard, tags or custom fields, changing stages or their probabilities, import or export, and reasons for losing a deal.

## 2. Records

All four records have an `id` (integer), `created_at` and `updated_at` (timestamps, set by the backend). Text fields are trimmed; an empty optional field is stored as null.

### Organization

| Field | Type | Rules |
|---|---|---|
| name | text, up to 200 | Required |
| website | text, up to 300 | Optional. Must look like a web address, such as `northwind.com` or `https://northwind.com` |
| industry | text, up to 100 | Optional. Free text, with the industries already in use offered as suggestions |
| notes | text, up to 5,000 | Optional |

### Contact

| Field | Type | Rules |
|---|---|---|
| name | text, up to 200 | Required |
| email | text, up to 254 | Optional. Must look like an email address |
| phone | text, up to 50 | Optional. Any format |
| job_title | text, up to 150 | Optional |
| organization_id | link to Organization | Optional. Set to null when the organization is deleted |
| status | `lead`, `qualified` or `customer` | Required. Defaults to `lead` |

### Deal

| Field | Type | Rules |
|---|---|---|
| name | text, up to 200 | Required |
| organization_id | link to Organization | Optional. Set to null when the organization is deleted |
| main_contact_id | link to Contact | Optional. Set to null when the contact is deleted |
| stage | `new`, `qualified`, `proposal`, `negotiation`, `won`, `lost` | Required |
| value_cents | whole number of US cents, 0 or more | Required. Entered and shown in dollars |
| probability | whole number, 0 to 100 | Set from the stage. Can be changed by hand |
| close_date | date | Optional. The expected close date while open, and the actual one once won or lost |
| closed_at | date | Set by the backend to the close date when the deal is won or lost, and cleared when it reopens. Used for the 90-day board window and the monthly charts |
| board_position | whole number | The card's place within its stage column, 0 at the top |

### Activity

| Field | Type | Rules |
|---|---|---|
| kind | `note`, `call`, `email`, `stage_change`, `status_change` | The first three are logged by the user. The last two are written by the backend |
| contact_id | link to Contact | Exactly one of `contact_id` and `deal_id` is set |
| deal_id | link to Deal | |
| description | text, up to 5,000 | Required for user activities. For system entries, the generated text |
| occurred_at | date and time | Required. Defaults to now |
| follow_up_date | date | Optional. User activities only |
| follow_up_done | true or false | Defaults to false. Only meaningful with a follow-up date |

System entries (`stage_change`, `status_change`) can't be edited or deleted on their own. They go when their deal or contact is deleted.

## 3. Business rules

These are the rules from the intent, stated so they can be tested. The backend enforces every one, so the result is the same whichever screen made the change.

| ID | Rule | SC |
|---|---|---|
| RULE-1 | Each stage's usual probability: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%. A new deal takes its stage's probability unless one is given. | 4 |
| RULE-2 | When a deal's stage changes, by drag, keyboard or form, its probability becomes the new stage's usual probability, even if it was set by hand. A probability changed by hand without a stage change is kept. If the same save changes both the stage and the probability, the probability given is kept. | 4 |
| RULE-3 | Moving a deal to Won or Lost sets `close_date` and `closed_at` to today. The close date can be edited afterwards, and `closed_at` follows it. | 4 |
| RULE-4 | A Won or Lost deal can move to any open stage. It takes that stage's probability, `closed_at` is cleared and `close_date` is kept (decision 4). | 4 |
| RULE-5 | Every change of stage writes a `stage_change` activity on the deal: "Moved from Proposal to Negotiation". A change of place within the same column writes nothing. | 5 |
| RULE-6 | When a deal moves to Won and its main contact's status isn't `customer`, the contact's status becomes `customer` and a `status_change` activity is written on the contact: "Status changed from Qualified to Customer". Reopening the deal leaves the status alone. Any other change of status, such as one made in the edit form, writes the same kind of entry (decision 5). | 4, 5 |
| RULE-7 | A deal is late when its stage is open (not Won or Lost) and its close date is before today. A deal with no close date is never late. | 4 |
| RULE-8 | A contact's timeline shows the contact's own activities, plus every activity on deals where they're currently the main contact. A deal's timeline shows its own activities. Both are newest first, by `occurred_at`. | 5 |
| RULE-9 | Expected revenue of a set of deals is the sum of value × probability. Open pipeline figures include open deals only. | 4, 6 |
| RULE-10 | Deleting an organization keeps its contacts and deals, with no organization. | 2 |
| RULE-11 | Deleting a contact deletes the contact's own activities. Deals where they were the main contact are kept, with no main contact. Activities on those deals stay with the deals. | 2 |
| RULE-12 | Deleting a deal deletes its activities, including its stage changes. | 2 |
| RULE-13 | A follow-up is overdue when it's not done and its date is before today. It's upcoming when it's not done and due between today and 7 days from today, both included. | 5 |
| RULE-14 | Board order: a new deal goes to the top of its column. A moved deal goes exactly where it was dropped, and the other cards in the old and new columns close up or make room. Positions are saved by the backend in the same transaction as the stage change. | 4 |
| RULE-15 | Money is stored in whole cents and shown in US dollars, always with the currency: `$12,500` in tables and cards, `$1.2M` on chart axes. Values are whole dollars in forms; cents are kept if the sample data has them. | 6, 7 |

## 4. Requirements by section

### Everywhere

- **APP-1** The top bar shows the Accountable name and links to the five sections in this order: Dashboard, Pipeline, Deals, Contacts, Organizations. The current section is marked. **[SC 1]**
- **APP-2** Each section and each record has its own address, so refresh, back and forward work, and a record's link can be opened in a new tab: `/`, `/pipeline`, `/deals`, `/deals/:id`, `/contacts`, `/contacts/:id`, `/organizations`, `/organizations/:id`. An unknown address or a deleted record shows a "Not found" page with a link to the dashboard. **[SC 2]**
- **APP-3** Every change is saved to the database as soon as it's made. A short message confirms each save or delete ("Deal saved", "Contact deleted"). If a save fails, the message says so and the screen shows the data as it was. **[SC 2]**
- **APP-4** The browser console shows no errors or warnings during normal use. **[SC 10]**

### Tables (Organizations, Contacts, Deals)

- **TABLE-1** Each table has a search box above it. Typing filters the rows straight away, without pressing Enter, ignoring case and matching any part of the searched columns listed below. **[SC 2]**
- **TABLE-2** Clicking a column heading sorts by that column, clicking again reverses it, and the heading shows the direction. Text sorts A to Z ignoring case, money and dates sort by value, and empty values go last. **[SC 2]**
- **TABLE-3** Each table has a "New organization", "New contact" or "New deal" button that opens the form. **[SC 2]**
- **TABLE-4** Each row has Edit and Delete actions, in a row menu that opens with a click or the keyboard. Clicking the row's name opens the record's page. **[SC 2]**
- **TABLE-5** Rows are paged, 25 to a page by default, with a choice of 25, 50 or 100, and the count is shown: "Showing 1–25 of 412". Search and sort cover every row, not just the page. **[SC 9]**
- **TABLE-6** The search, sort, page size and status filter are kept in the address, so refresh and back keep them.

| Table | Columns, in order | Searched | Default sort |
|---|---|---|---|
| Organizations | Name, Industry, Website, Contacts (count), Open deals (count), Open value | Name, industry, website | Name, A to Z |
| Contacts | Name, Status, Job title, Organization, Email, Phone | Name, email, phone, job title, organization name | Name, A to Z |
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Close date | Name, organization name, main contact name | Close date, soonest first |

### Organizations

- **ORG-1** Add, edit and delete organizations from the table, with the form in [Forms](#forms). **[SC 2]**
- **ORG-2** An organization's page shows its details, its contacts (name, job title, status) and its deals (name, stage, value, close date), each linking to their pages. It has Edit and Delete actions, "New contact" and "New deal" buttons that open the form with this organization filled in, and figures for its open pipeline and the value it's won. **[SC 3]**

### Contacts

- **CON-1** Add, edit and delete contacts from the table. A new contact starts as a lead. **[SC 2]**
- **CON-2** Above the table, a filter chooses All, Leads, Qualified or Customers, each with its count. It works together with the search. **[SC 3]**
- **CON-3** A contact's page shows their details with a status badge, their organization as a link, the deals where they're the main contact, and their timeline (RULE-8). It has Edit, Delete and "Log activity" actions. **[SC 3, 5]**

### Deals

- **DEAL-1** Add, edit and delete deals from the table. **[SC 2]**
- **DEAL-2** Late deals (RULE-7) show a "Late" badge beside the close date, in the table and on the deal's page. **[SC 4]**
- **DEAL-3** A deal's page shows its name, stage, value, probability, expected revenue, close date, organization and main contact (as links), and its timeline. It has Edit, Delete and "Log activity" actions, and a stage control that moves the deal to any stage, with the same results as a move on the board. **[SC 3, 5]**
- **DEAL-4** In the deal form, choosing a stage fills in that stage's probability, which can then be changed. Choosing an organization lists its contacts first in the main contact field. **[SC 4]**

### Pipeline

- **PIPE-1** The board has six columns in order: New, Qualified, Proposal, Negotiation, Won, Lost. Open columns show every open deal at that stage. Won and Lost show the deals whose `closed_at` is in the last 90 days, newest first by default, with a line at the bottom: "Deals closed more than 90 days ago are in Deals", linking to the Deals table filtered to that stage. **[SC 4]**
- **PIPE-2** Above the board: the number of open deals, their total value and their expected revenue. Each column heading shows its stage name, the number of cards, its total value and its expected revenue. All of these update as soon as a card moves, before the save finishes. **[SC 4]**
- **PIPE-3** A card shows the deal name, organization, value, probability, close date and the main contact's name. A late card shows a "Late" badge. Clicking the card opens the deal's page. **[SC 4]**
- **PIPE-4** Dragging a card to another column changes its stage (RULE-2 to RULE-6); dragging it within a column changes its place. A card can be dropped at any point in a column, and a gap shows where it will land. After the drop, the card stays exactly there, including after a refresh (RULE-14). If the save fails, the card goes back and a message says so. **[SC 4]**
- **PIPE-5** Each column has a "+" button in its heading that opens the new deal form with that stage chosen. The new card appears at the top of the column. **[SC 4]**
- **PIPE-6** Moving with the keyboard: focus a card, press Space to pick it up, use the arrow keys to move it between and within columns, Space to drop and Escape to cancel. A screen reader hears each step ("Picked up Acme renewal. Over Proposal, position 2 of 5."). Each card also has a "Move to" menu listing the other stages, for anyone who prefers not to drag. **[SC 8]**

### Activities

- **ACT-1** "Log activity" on a contact or deal opens the activity form: type (note, call or email), description, when it happened (defaulting to now), and an optional follow-up date. **[SC 5]**
- **ACT-2** Timeline entries show an icon for the type, the description, the date and time, and the follow-up date if there is one, with a "Done" checkbox. Entries from a deal shown on a contact's timeline name the deal, with a link. System entries are shown more quietly, with no actions. **[SC 5]**
- **ACT-3** User activities can be edited and deleted from their timeline entry. Deleting asks first. **[SC 5]**
- **ACT-4** Ticking "Done" on a follow-up, on a timeline or the dashboard, saves straight away and takes it off the dashboard's list. Unticking brings it back. **[SC 5]**

### Dashboard

The dashboard is the landing page at `/`. Its layout is in [Dashboard layout](#dashboard-layout).

- **DASH-1** Four headline figures: open pipeline (total value of open deals), expected revenue (RULE-9), revenue won this month, and win rate over the last 12 months (deals won ÷ deals closed, as a percentage). Each has a short comparison where it helps, such as "vs $38,200 last month". **[SC 6]**
- **DASH-2** A line chart of revenue won by month and a bar chart of deals won by month, over the last 12 months up to and including this month, using `closed_at`. Months with nothing won show as zero. Hovering or focusing a point shows the month and its figure. **[SC 6, 7]**
- **DASH-3** A sales funnel of the value reaching each stage (decision 3), New to Won, with each stage's value and the share of New's value that reached it. **[SC 6, 7]**
- **DASH-4** A pipeline visual: a block for each open stage, sized by its total value, with the value, count, share and expected revenue of each. Clicking a stage opens the Pipeline. **[SC 7]**
- **DASH-5** Recent activity: the 10 newest activities of any kind, each with its type icon, description, the contact or deal it belongs to (linked) and how long ago it happened ("2 hours ago"). **[SC 6]**
- **DASH-6** Follow-ups, in two groups: Overdue and Next 7 days (RULE-13), each sorted by date, earliest first. Each shows the description, the contact or deal (linked), the due date and a "Done" checkbox. Overdue dates are marked in Raspberry. **[SC 5, 6]**
- **DASH-7** Every figure on the dashboard comes from the database when the page opens, so a deal just won or a follow-up just logged shows straight away. **[SC 6]**
- **DASH-8** Each chart has a "View as table" control that shows the same figures as a table, for keyboard and screen reader users. **[SC 7, 8]**

### Deleting

- **DEL-1** Delete always asks in a dialog that names the record and says, with counts, what happens to linked records. Cancel is focused first. Examples:
  - Organization: "Delete Northwind Traders? Its 4 contacts and 3 deals will be kept, no longer linked to an organization."
  - Contact: "Delete Maria Lopez? This contact's 6 activities will be deleted. The 2 deals where they're the main contact will be kept, with no main contact."
  - Deal: "Delete Acme renewal? Its 9 activities, including stage changes, will be deleted."
  - Activity: "Delete this call from 3 Dec 2026?"
  - Parts with a count of zero are left out. **[SC 2]**
- **DEL-2** After deleting from a record's own page, the app goes to that section's table.

### Forms

- **FORM-1** Add and edit open in a dialog over the current screen, titled "New deal", "Edit deal" and so on. Focus goes to the first field. Enter in a single-line field saves; Escape or Cancel closes without saving, asking first if anything was changed. **[SC 2, 8]**
- **FORM-2** Required fields are marked "Required" in their label. Errors show under the field when it's left or when Save is pressed, in plain words: "Enter a name", "Enter an email address like name@company.com", "Enter a web address like company.com", "Enter a value of $0 or more". The backend checks the same rules and its errors show in the same places. **[SC 2]**
- **FORM-3** Links to other records (organization, main contact) use a searchable picker that works with the keyboard, with a "None" option.
- **FORM-4** Money fields take dollars, with or without commas, and show the `$` sign inside the field. Probability takes 0 to 100 with a `%` sign.

### Empty states

- **EMPTY-1** Every list, table, board column, timeline and dashboard panel has an empty state that says what's missing and what to do next, with a button where one makes sense. A search with no matches says so and offers to clear the search. Examples: **[SC 7]**
  - Deals table: "No deals yet. Add your first deal to start your pipeline." [New deal]
  - Search: "No contacts match "smth"." [Clear search]
  - Pipeline column: "No deals in Proposal." [+ Add deal]
  - Won column: "No deals won in the last 90 days."
  - Timeline: "Nothing logged yet. Log a call, email or note to keep track." [Log activity]
  - Follow-ups: "No follow-ups due. You're up to date."
  - Charts: "No deals won in the last 12 months." with the empty axes still drawn.

### Keyboard and accessibility

- **A11Y-1** Every action can be done with the keyboard alone, in a sensible tab order. Focus is always visible (see [Focus](#focus)). **[SC 8]**
- **A11Y-2** Dialogs keep focus inside while open and return it to the button that opened them when they close. **[SC 8]**
- **A11Y-3** All text meets WCAG AA: 4.5:1 for normal text, 3:1 for large text, icons and chart marks. Status, stage and late information never rely on color alone; each has a text label. **[SC 7]**
- **A11Y-4** The page has one `h1` per screen, landmarks for the top bar and main content, labels on every field and icon button, and a "Skip to content" link as the first thing focused.

### Sample data and reset

- **SEED-1** When the database file doesn't exist, the backend creates it and fills it with sample data before it starts serving. **[SC 1]**
- **SEED-2** The sample data has 12 organizations across at least six industries (such as software, manufacturing, healthcare, retail, logistics, finance), 40 contacts at every status, 40 deals at every stage, and about 120 activities. It includes deals won and lost across the past 12 months (so every month of the charts has something), open deals with close dates over the next few months, three or four late deals, follow-ups due in the next few days and a few overdue, some done, and the stage change entries that the deals' history implies. Names are made up and realistic; no real companies. **[SC 1]**
- **SEED-3** All sample dates are relative to the day the data is made, so it never looks stale. The data is the same every time for a given day (fixed random seed), so tests can rely on it. **[SC 1]**
- **SEED-4** `npm run seed` deletes all data and loads the sample data. It asks "This deletes all your data and loads the sample data. Type yes to continue." and does nothing unless the answer is `yes`; `npm run seed -- --yes` skips the question. It works while the app is running; a refresh shows the new data. **[SC 2]**
- **SEED-5** `npm run seed -- --large` loads a large set for speed checks: about 50 organizations, 400 contacts, 1,000 deals and 5,000 activities. **[SC 9]**

### Setup and running

- **RUN-1** `npm run dev` on a fresh copy, with only Node (24 or later) and uv installed, installs everything it needs the first time (npm packages, Python and Python packages), creates the database, starts the backend and the frontend, and prints the address to open: `http://localhost:5173`. Later runs skip what's already installed. It works the same on Mac, Linux and Windows. **[SC 1]**
- **RUN-2** After the first run, Accountable works without an internet connection. Fonts and icons are installed as packages and served by the app. **[SC 1]**
- **RUN-3** Ctrl+C in the terminal stops the backend and frontend together, leaving no process behind.
- **RUN-4** `npm test` runs every unit and end-to-end test and fails if any fails. It needs nothing else running and never touches the user's database.

### Speed

- **PERF-1** With the large data set (SEED-5) on a typical laptop: each section opens in under 1 second, searching and sorting a table respond in under 100 ms per keystroke or click, a card dropped on the board settles at once with the totals updated, and the dashboard's figures load in under 500 ms. **[SC 9]**

## 5. Architecture

```
Browser (React app, port 5173)
   │  /api/*  (Vite proxies to the backend in development)
   ▼
FastAPI backend (port 8000)  ──  SQLAlchemy Core  ──  SQLite file data/accountable.db
```

### Repo layout

```
package.json            npm scripts and the frontend workspace
pyproject.toml, uv.lock Python project for the backend
scripts/                Node scripts behind npm run dev, seed and test
backend/accountable/    FastAPI app
  main.py               app, routers, startup (create and seed the database)
  db.py                 engine, tables (SQLAlchemy Core metadata), connection per request
  clock.py              today() and now(), the one place the date comes from
  rules.py              business rules: probabilities, moves, late, follow-up windows
  routers/              organizations, contacts, deals, activities, dashboard
  schemas.py            Pydantic request and response models
  seed.py               sample data and the large data set
backend/tests/          pytest
frontend/               React, Vite, TypeScript
  src/api/              typed API client and TanStack Query hooks
  src/pages/            one folder per section
  src/components/       shared parts: tables, forms, dialogs, badges, timeline, charts
  src/styles/           design tokens and global styles
e2e/                    Playwright tests
data/                   the database file (git-ignored)
```

### Backend

- **FastAPI** with **Pydantic** models for every request and response. All routes are under `/api`.
- **SQLAlchemy Core** table definitions and queries, no raw SQL and no ORM models. Foreign keys are on (`PRAGMA foreign_keys=ON`), with `ON DELETE SET NULL` for organization and main contact links and `ON DELETE CASCADE` for activities. Indexes on every foreign key, `deals(stage, board_position)`, `deals(closed_at)`, `activities(occurred_at)` and `activities(follow_up_date, follow_up_done)`.
- **Alembic** creates and updates the tables, so later changes have a path that keeps the user's data.
- Each request runs in one transaction. A move, a stage change and its timeline entries are saved together or not at all.
- The database path comes from `ACCOUNTABLE_DB_PATH`, defaulting to `data/accountable.db`. Tests set their own.
- `clock.today()` and `clock.now()` use the computer's local time. Tests replace them to fix the date.

### API

All bodies are JSON. Money is sent as `value_cents`. Dates are `YYYY-MM-DD`; date-times are ISO 8601 with the local offset. Validation errors return `422` with `{"errors": {"field": "message"}}`, using the messages in FORM-2. A missing record returns `404`.

| Method and path | What it does |
|---|---|
| `GET /api/organizations` | All organizations, each with contact count, open deal count and open value |
| `POST /api/organizations` | Create |
| `GET /api/organizations/{id}` | One organization with its contacts and deals |
| `PATCH /api/organizations/{id}` | Update the fields given |
| `GET /api/organizations/{id}/delete-impact` | `{contacts, deals}` counts for the confirm dialog |
| `DELETE /api/organizations/{id}` | Delete (RULE-10) |
| `GET /api/contacts` | All contacts, with organization name |
| `POST`, `GET /{id}`, `PATCH /{id}`, `DELETE /{id}` | As above. The single contact includes their organization and deals |
| `GET /api/contacts/{id}/delete-impact` | `{activities, deals}` |
| `GET /api/contacts/{id}/timeline` | RULE-8, newest first |
| `GET /api/deals` | All deals, with organization and main contact names and `is_late` |
| `POST`, `GET /{id}`, `PATCH /{id}`, `DELETE /{id}` | As above. `PATCH` applies RULE-2 to RULE-6 if the stage changes |
| `GET /api/deals/{id}/delete-impact` | `{activities}` |
| `GET /api/deals/{id}/timeline` | Newest first |
| `GET /api/pipeline` | Deals for the board: open deals and those closed in the last 90 days, ordered by stage and position, with totals per column and overall |
| `POST /api/deals/{id}/move` | `{stage, position}`: put the deal at that place in that stage's column (RULE-14) and apply the stage rules. Returns the updated deal and totals |
| `POST /api/activities` | Create a user activity on a contact or deal |
| `PATCH /api/activities/{id}` | Update a user activity, including `follow_up_done`. System entries return `409` |
| `DELETE /api/activities/{id}` | Delete a user activity. System entries return `409` |
| `GET /api/dashboard` | Every dashboard figure in one response: headline figures, 12 months of won revenue and counts, funnel, pipeline by stage, recent activity, overdue and upcoming follow-ups |

The list endpoints return every row, which is a few hundred kilobytes even with the large data set, and the frontend searches, sorts and pages them. If the data grows well past the MVP's size, these move to server-side paging without changing the screens.

### Frontend

Popular libraries rather than custom code, as `TECH_STACK.md` asks:

| Need | Library |
|---|---|
| Routing | React Router |
| Server data, caching, optimistic updates | TanStack Query |
| Tables (sort, filter, paging) | TanStack Table |
| Board drag and drop, with keyboard and screen reader support | dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`) |
| Charts | Recharts |
| Dialogs, menus, pickers, checkboxes (accessible primitives) | Radix UI |
| Forms and validation | React Hook Form with Zod |
| Save and error messages | Sonner |
| Icons | Lucide |
| Fonts, served locally | Fontsource (`@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono`) |
| Dates | date-fns |

Styling is CSS Modules with design tokens as CSS custom properties in `src/styles/tokens.css`, so every color, size and radius in [Visual design](#6-visual-design) has one source.

After any save, the affected queries refresh (the record, its table, its timeline, the pipeline and the dashboard). Board moves update the cache first, so the card and totals move at once, then roll back if the save fails.

### Commands

| Command | What it does |
|---|---|
| `npm run dev` | `scripts/dev.mjs`, using only Node's built-in modules so it runs before anything is installed: runs `npm install` if packages are missing or out of date, `uv sync`, then starts uvicorn and Vite together with labelled output. Ports come from `ACCOUNTABLE_API_PORT` (8000) and `ACCOUNTABLE_WEB_PORT` (5173) |
| `npm test` | Vitest, pytest, then Playwright, stopping with a failure if any fails |
| `npm run seed` | Resets the database to the sample data (SEED-4, SEED-5) |

### Testing

- **Backend (pytest):** every business rule in section 3, each with the date fixed through `clock`; validation messages; delete results and counts; the dashboard figures against a small known data set; the 90-day board window; the sample data's counts and spread.
- **Frontend (Vitest with Testing Library):** money and date formatting, late and follow-up logic shown in the UI, form validation, table search and sort, the totals recalculated after a move, empty states.
- **End to end (Playwright Test, installed Google Chrome):** starts its own backend and frontend on a fresh test database. Covers each success criterion: land on the dashboard with sample data; add, search, sort, edit and delete each record and see it after a reload; delete dialog counts; contact status filter; drag a card between and within columns and reload; move a card with the keyboard; win a deal and see the contact become a customer; log an activity and follow-up and see them on the timelines and dashboard; mark a follow-up done; no console errors on any page.

## 6. Visual design

The look follows the brand skill and is called "Midnight hero" (decision 8). Each of the two main screens opens on one large rounded Midnight panel holding the screen's title and its most important figures, so the big picture comes first. Everything below it is white panels on the cool grey page, with Midnight ink and the brand colors used for meaning (stages, statuses, charts) rather than decoration. Other sections (Deals, Contacts, Organizations and the record pages) use the light panels only, with the title on the page, so the Midnight panel stays special to the dashboard and the pipeline.

### Color

Brand colors, with darker shades for text and fine marks so they meet AA on white and on the page background (decision 1). Ratios are against white, then against `#F0F4F5`.

| Token | Value | Use | Contrast |
|---|---|---|---|
| `--page` | `#F0F4F5` | Page background | |
| `--panel` | `#FFFFFF` | Panels, cards, dialogs, table rows | |
| `--ink` | Midnight `#073B4C` | Headings, body text, primary icons | 12.1, 10.9 |
| `--ink-muted` | `#52707A` | Secondary text, labels, axis text, timestamps | 5.3, 4.8 |
| `--line` | `#DCE5E8` | Table row dividers and chart grid lines only, never panel outlines | |
| `--sea-green` | `#06D6A0` | Primary button fill (Midnight text, 6.4), New stage, large fills | |
| `--sea-green-ink` | `#047F5F` | Sea Green text and small icons | 5.0, 4.5 |
| `--sea-green-mark` | `#049F77` | Sea Green chart lines and small marks | 3.4, 3.0 |
| `--marigold` | `#FFC145` | Qualified stage and status fills (Midnight text, 7.5) | |
| `--marigold-ink` | `#976400` | Marigold text | 5.1, 4.6 |
| `--marigold-mark` | `#BF8000` | Marigold chart marks | 3.3, 3.0 |
| `--coral` | `#F78C6B` | Proposal stage and Lead status fills (Midnight text, 5.1) | |
| `--coral-ink` | `#CD390B` | Coral text | 5.0, 4.5 |
| `--coral-mark` | `#F3592A` | Coral chart marks | 3.4, 3.0 |
| `--cerulean` | `#118AB2` | Negotiation stage, links in large text, focus ring, chart marks | 4.0, 3.6 |
| `--cerulean-ink` | `#0F789B` | Links and Cerulean text at normal size; fill behind small white text | 5.0, 4.5 |
| `--raspberry` | `#EF476F` | Lost stage, Late and Overdue markers, destructive button fill with large or bold text | 3.6, 3.3 |
| `--raspberry-ink` | `#D91342` | Raspberry text, and fill behind small white text such as the Late badge and the Lost column heading | 5.1, 4.6 |
| `--sea-mist` | `#CDD8DB` | Secondary text, labels and axis text on Midnight panels | 8.3 on Midnight |
| `--mist-08` | Sea Mist at 8% (`rgb(205 216 219 / 8%)`) | Tiles inside a Midnight panel, such as the headline figures | |

Tints for badge backgrounds and hover states are each brand color mixed with white (about 15%), always with the matching `-ink` color as text: `#DAF9F1` Sea Green, `#FFF6E3` Marigold, `#DBEDF3` Cerulean, `#FDE3E9` Raspberry.

**On Midnight panels** only three colors are used for text and marks: white for main figures and headings (12.1:1), `--sea-mist` for everything secondary (8.3:1), and the full brand Sea Green `#06D6A0` for the one figure or line that should stand out (6.4:1). Cerulean and Raspberry are never used on Midnight, because they fall below 3:1 on the tiles.

**Stage colors** (decision 2): New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean, Won Midnight, Lost Raspberry. They appear as solid column headings on the board, as dots and tints in stage badges, and as fills in the pipeline visual and the funnel, always next to the stage name. Where a stage color carries small white text, it uses its darker shade: Negotiation `--cerulean-ink`, Lost `--raspberry-ink`. Sea Green, Marigold and Coral always carry Midnight text.

**Status colors** (three side by side): Lead Coral, Qualified Marigold, Customer Sea Green, as tinted badges with the status name.

**Charts:**
- **Revenue won** sits inside the dashboard's Midnight panel, full width and about 260px tall. The line is Sea Green, 3px, with round joins. Below it, a Sea Green area fill fades from about 30% to nothing, the one gradient in the app. Points are Midnight circles with a Sea Green ring; the current month's point is solid Sea Green with a white ring and a dotted guide line down to the axis. The highest month is labelled with its figure in Sea Green. Grid lines are Sea Mist at 14%, axis labels Sea Mist in JetBrains Mono 12px (`$0` to `$100k`), month labels in Instrument Sans with the current month in white, 600. Hovering or focusing a point shows a white tooltip with the month, the number of deals and the revenue in Midnight.
- **Deals won** is a white panel with the 12-month total as a large figure ("13 deals won since January") above `--sea-green-mark` bars, `--line` grid lines and the current month's label in Midnight, 600.
- **Stage-based charts** use the stage colors, with `-mark` shades where a mark is thin.

### Type

Fonts are served locally through Fontsource.

| Role | Font | Size and weight |
|---|---|---|
| Page title (`h1`) | Instrument Sans | 28px, 600 |
| Panel title (`h2`) | Instrument Sans | 18px, 600 |
| Body, table cells, form fields | Instrument Sans | 14px, 400; labels 13px, 500 |
| Small text (timestamps, captions) | Instrument Sans | 12px, 400, `--ink-muted` |
| Headline figures | JetBrains Mono | 32px, 600 |
| Money, percentages, counts, dates in tables and cards | JetBrains Mono | 13 to 14px, 500, with tabular figures |
| Accent | Instrument Serif, italic | 20px, used once on the dashboard under the title ("Here's how sales are going this month."), and in the "Not found" page. Nowhere else |

Line height 1.5 for body text, 1.2 for headings. Sentence case for all titles, labels and buttons.

### Shape, space and depth

- 4px spacing grid. Page padding 32px; gaps between panels 24px, on a 12-column grid; padding inside panels 24px, and 32px inside the Midnight panels.
- Radius: panels, Midnight panels and dialogs 16px; tiles inside a Midnight panel and stage blocks 12px; cards and inputs 10px; buttons 8px; badges, chips and board column headings fully rounded.
- Panels have no outline. They stand off the page with a soft shadow: `0 1px 2px rgb(7 59 76 / 6%), 0 4px 16px rgb(7 59 76 / 6%)`. A card being dragged lifts with a larger shadow and a slight tilt.
- No borders on one edge of a panel or card, and no line across the top of the page. The top bar is a white panel with the same radius and shadow, set inside the page padding. Late cards are marked with a badge, not a colored edge.
- Content width up to 1440px, centered. Designed for screens 1280px wide and up; it stays usable down to 1024px. The board's six columns share the width equally with 16px gaps (decision 9) and never get narrower than 200px; below that, the board scrolls sideways.

### Focus

Every focusable element shows a 2px Cerulean ring with a 2px gap (`outline: 2px solid var(--cerulean); outline-offset: 2px`), on keyboard focus only (`:focus-visible`). Cerulean against white is 4.0:1, above the 3:1 needed. Inside a Midnight panel the ring is Sea Green instead (6.4:1), because Cerulean is too close to Midnight there.

### Components

- **Buttons:** primary is Sea Green with Midnight text, 600, with a leading icon; on the dashboard and pipeline it sits at the top right of the Midnight panel ("New deal"). Secondary is white with Midnight text and a soft shadow. Quiet buttons are text only, in `--cerulean-ink` on white (with a Cerulean tint on hover) and in Sea Mist on Midnight; "View as table" and "Open pipeline" are quiet buttons with an icon. Destructive is `--raspberry-ink` with white text. Heights 36px (default) and 32px (quiet and in tables). Each screen has at most one primary button.
- **Badges and chips:** stage and status badges are tinted pills with a colored dot and the name. Late is a solid `--raspberry-ink` pill with white text, 12px, 600: "Late". Counts beside a group heading are small round chips in JetBrains Mono: solid `--raspberry-ink` with white text for overdue, `--page` with `--ink-muted` text otherwise.
- **Tables:** white panel; header row in 12px, 600, `--ink-muted`; rows 48px high with `--line` dividers between them; hover tints the row with `--page`. Numbers right-aligned in JetBrains Mono.
- **Board columns:** untinted, straight on the page background. Each column starts with a solid stage-colored heading pill, 40px tall and fully rounded, with the stage name (14px, 600), the card count in JetBrains Mono and a round 28px "+" button at the right (a 12% Midnight circle on the light pills, a 16% white circle on the dark ones). Under the pill, a line with the column's total value in JetBrains Mono at the left and "Expected $47,125" at the right in `--ink-muted`. Cards follow, 12px apart. Won and Lost end with the note "Deals closed more than 90 days ago are in Deals", with Deals as a link.
- **Pipeline cards:** white, 10px radius, soft shadow, 12px padding, and a grab cursor; hover deepens the shadow. A late card has the Late pill at the top. Then the deal name in 14px, 600; the organization with a small building icon and the main contact with a small person icon, both 13px `--ink-muted`; and a footer with the value in JetBrains Mono 14px, 600 and the probability in 12px `--ink-muted` at the left, and the close date in JetBrains Mono 12px at the right, in `--raspberry-ink` 600 when the deal is late.
- **Headline figure tiles** (inside the Midnight panel): `--mist-08` background, 12px radius, 20px padding. A Sea Mist label with a small icon, the figure in JetBrains Mono 32px, 600 in white, and a Sea Mist note below with its numbers in white ("vs $74,800 last month"). Revenue won this month is the one figure in Sea Green.
- **Pipeline by stage:** four stage blocks side by side, 8px apart, each as wide as its share of the open value, at least 144px tall, 12px radius, filled with the stage color. Each block shows the stage name at the top and the value at the bottom, both 24px, 600 (the value in JetBrains Mono). Under each block: "6 deals · 18%" and "Expected $14,200" in `--ink-muted`. Clicking a block opens the Pipeline.
- **Funnel:** one row per stage, New to Won. Each row has the stage dot and name at the left and the value and its share of New at the right, above a 32px track in `--page` with the stage-colored bar centered in it, as wide as its share. A footer note in a `--page` box sums it up: "40% of the value that entered New was won."
- **Follow-ups:** two groups, Overdue and Next 7 days, each with a count chip. Each row has a checkbox, the description, the linked deal or contact below it in `--cerulean-ink` with a small icon, and the date at the right in JetBrains Mono (overdue dates in `--raspberry-ink`, 600). Rows tint with `--page` on hover.
- **Timeline and recent activity:** a vertical list with a 32px type icon in a tinted circle for each entry (call Sea Green, email Cerulean, note Marigold, system entries `--page` with a muted icon), joined by a 2px `--line` rail. Each entry has the description (system entries in `--ink-muted`), the linked deal or contact below it in `--cerulean-ink`, and the time at the right in 12px `--ink-muted` ("2 hours ago").
- **Dialogs:** white, 16px radius, 560px wide for forms, over a Midnight overlay at 40%.

### Layout

**Top bar:** a white panel, 64px tall, 16px radius, inside the page padding. At the left, the brand mark (a 32px Midnight square with 8px radius holding a Sea Green check) and "Accountable" in Instrument Sans 18px, 600. In the middle, the five section links as a segmented control: a `--page` track with 4px padding holding the links (14px, 500, `--ink-muted`), with the current section as a solid Midnight pill with white text. Nothing on the right in the MVP.

**Other section pages** (Deals, Contacts, Organizations) start with the title on the page, a one-line description in `--ink-muted`, and the page's main action at the right, then a white panel with the table.

**Record pages:** two columns. The left (about a third) is a details panel with the fields, Edit and Delete. The right holds linked records and the timeline, with "Log activity" at the top of the timeline.

#### Dashboard layout

1. The top bar.
2. **The Midnight panel**, full width:
   - At the top: "Dashboard" in white, the serif accent line in Sea Mist below it, and at the right today's date in JetBrains Mono ("Wednesday 2 December 2026") and the "New deal" button.
   - A row of four headline figure tiles (DASH-1).
   - The revenue won line chart across the full width, with its title, the 12-month total ("$511,550 won from January to December 2026"), a legend and "View as table".
3. A row of white panels: pipeline by stage (8 of 12 columns) beside deals won by month (4 columns).
4. A row of three equal white panels: the funnel, follow-ups, and recent activity.

#### Pipeline layout

1. The top bar.
2. **A slimmer Midnight panel**, full width: "Pipeline" in white with "Drag a card to change its stage or its place in a column." in Sea Mist below it; at the right, three `--mist-08` tiles for open deals, total value and expected revenue (JetBrains Mono 24px, white, with expected revenue in Sea Green), and the "New deal" button.
3. The six columns side by side, sharing the width (decision 9). Each column grows with its cards and the page scrolls; with the large data set, a column longer than the window scrolls on its own.

### Tone

Plain business English, short labels, no exclamation marks, no jargon. Buttons say what they do ("Save deal", "Delete contact", "Log activity"). Messages are short and factual ("Deal moved to Negotiation"). Money always has its currency.

## 7. Traceability

| Success criterion in the intent | Requirements |
|---|---|
| 1. Start with one command, sample data everywhere | APP-1, SEED-1 to SEED-3, RUN-1, RUN-2 |
| 2. Add, find, sort, edit, delete, kept after refresh and restart, required fields, delete rules, reset | APP-2, APP-3, TABLE-1 to TABLE-6, ORG-1, CON-1, DEAL-1, DEL-1, DEL-2, FORM-1, FORM-2, RULE-10 to RULE-12, SEED-4 |
| 3. Status filter, linked records on each page | CON-2, ORG-2, CON-3, DEAL-3 |
| 4. Board moves, probabilities, positions, totals, add in column, late deals, winning and reopening | PIPE-1 to PIPE-5, DEAL-2, DEAL-4, RULE-1 to RULE-4, RULE-6, RULE-7, RULE-14 |
| 5. Timelines, follow-ups on the dashboard | ACT-1 to ACT-4, CON-3, DEAL-3, DASH-6, RULE-5, RULE-8, RULE-13 |
| 6. Dashboard figures match the data | DASH-1 to DASH-7, RULE-9 |
| 7. Sharp, on brand, AA contrast, empty states, stunning dashboard | Section 6, A11Y-3, EMPTY-1, DASH-2 to DASH-4, DASH-8 |
| 8. Keyboard alone | PIPE-6, FORM-1, A11Y-1, A11Y-2, A11Y-4, DASH-8 |
| 9. Quick with 1,000 deals and 5,000 activities | TABLE-5, SEED-5, PERF-1 |
| 10. Used end to end in a real browser, no console errors | APP-4, the end-to-end tests, and a person checking every screen by eye |
