# Spec: Accountable

This spec describes Accountable as it stands today: what it's for, how it behaves and how it looks. It's the one description of the product. Every change updates it in the same branch, so it always matches the code.

Requirements and rules have IDs (such as `DEAL-4` and `RULE-14`) so plans, tests, code and reviews can point at them. Points that needed a choice are explained in [Design decisions](#7-design-decisions).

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

## 2. Records

All four records have an `id` (integer), `created_at` and `updated_at` (timestamps, set by the backend). Text fields are trimmed; an empty optional field is stored as null.

### Organization

A company we do business with. An organization has many contacts and many deals.

| Field | Type | Rules |
|---|---|---|
| name | text, up to 200 | Required |
| website | text, up to 300 | Optional. Must look like a web address, such as `northwind.com` or `https://northwind.com` |
| industry | text, up to 100 | Optional. Free text, with the industries already in use offered as suggestions |
| notes | text, up to 5,000 | Optional |

### Contact

A person we deal with, including leads and customers. A lead is a contact with the lead status, so there's no separate list of leads.

| Field | Type | Rules |
|---|---|---|
| name | text, up to 200 | Required |
| email | text, up to 254 | Optional. Must look like an email address |
| phone | text, up to 50 | Optional. Any format |
| job_title | text, up to 150 | Optional |
| organization_id | link to Organization | Optional. Set to null when the organization is deleted |
| status | `lead`, `qualified` or `customer` | Required. Defaults to `lead` |

### Deal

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

### Activity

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

System entries (`stage_change`, `status_change`) can't be edited or deleted on their own. They go when their deal or contact is deleted.

## 3. Business rules

The backend enforces every rule, so the result is the same whichever screen made the change.

| ID | Rule |
|---|---|
| RULE-1 | Each stage's usual probability: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%. A new deal takes its stage's probability unless one is given. |
| RULE-2 | When a deal's stage changes, by drag, keyboard or form, its probability becomes the new stage's usual probability, even if it was set by hand. A probability changed by hand without a stage change is kept. If the same save changes both the stage and the probability, the probability given is kept. |
| RULE-3 | Moving a deal to Won or Lost sets `close_date` and `closed_at` to today, unless the same save gives a close date. The close date can be edited afterwards, and `closed_at` follows it. A Won or Lost deal must have a close date. |
| RULE-4 | A Won or Lost deal can move to any open stage. It takes that stage's probability, `closed_at` is cleared and `close_date` is kept (decision 4). |
| RULE-5 | Every change of stage writes a `stage_change` activity on the deal: "Moved from Proposal to Negotiation". A change of place within the same column writes nothing, and neither does creating a deal. |
| RULE-6 | When a deal moves to Won, or is created as Won, and its main contact's status isn't `customer`, the contact's status becomes `customer` and a `status_change` activity is written on the contact: "Status changed from Qualified to Customer". Reopening the deal leaves the status alone. Any other change of status, such as one made in the edit form, writes the same kind of entry (decision 5). |
| RULE-7 | A deal is late when its stage is open (not Won or Lost) and its close date is before today. A deal with no close date is never late. |
| RULE-8 | A contact's timeline shows the contact's own activities, plus every activity on deals where they're currently the main contact; when the main contact changes, those entries move to the new contact. A deal's timeline shows its own activities. Both are newest first by `occurred_at`, then by `id`, newest first. |
| RULE-9 | Expected revenue of a set of deals is the sum of value × probability, rounded once at the end: `(sum of value_cents × probability + 50) // 100`. The frontend uses the same formula, so totals on the board match the saved ones to the cent. Open pipeline figures include open deals only. |
| RULE-10 | Deleting an organization keeps its contacts and deals, with no organization. |
| RULE-11 | Deleting a contact deletes the contact's own activities. Deals where they were the main contact are kept, with no main contact. Activities on those deals stay with the deals. |
| RULE-12 | Deleting a deal deletes its activities, including its stage changes. |
| RULE-13 | A follow-up is overdue when it's not done and its date is before today. It's upcoming when it's not done and due between today and 7 days from today, both included. |
| RULE-14 | Board order is `board_position`, then `id`. A new deal goes to the top of its column, and so does a deal whose stage changes through the form or its page. A deal moved on the board goes exactly where it was dropped, and the other cards in the old and new columns close up or make room. In Won and Lost, positions count only the cards the board shows (closed in the last 90 days); older cards are numbered after them, in their order. Positions are saved in the same transaction as the stage change. |
| RULE-15 | Money is stored in whole cents and shown in US dollars, always with the currency: `$12,500` in tables and cards, `$1.2M` on chart axes. Cents show only when a value has them. Forms take dollars, with cents if typed. |

## 4. Requirements by section

### Everywhere

- **APP-1** The top bar shows the Accountable name and links to the five sections in this order: Dashboard, Pipeline, Deals, Contacts, Organizations. The current section is marked. At the right is the mode button (MODE-1).
- **APP-2** Each section and each record has its own address, so refresh, back and forward work, and a record's link can be opened in a new tab: `/`, `/pipeline`, `/deals`, `/deals/:id`, `/contacts`, `/contacts/:id`, `/organizations`, `/organizations/:id`. An unknown address or a deleted record shows a "Not found" page with a link to the dashboard.
- **APP-3** Every change is saved to the database as soon as it's made, and is still there after a refresh and after a restart. A short message confirms each save or delete made through a form or dialog ("Deal saved", "Contact deleted"); a move on the board confirms itself by the card moving. If a save fails, the message says so and the screen shows the data as it was. A failed refresh doesn't replace a page that has already loaded; a page shows a load error, with Try again, only when it has nothing to show.
- **APP-4** The browser console shows no errors or warnings during normal use.

### Light and dark mode

- **MODE-1** The top bar, on every page including "Not found", has a mode button at the right. In light mode it reads "Dark mode" with a moon icon; in dark mode it reads "Light mode" with a sun icon. Pressing it, by click or keyboard, switches the whole app at once, without a reload, keeping what's on screen (search, sort, page, scroll position) and leaving focus on the button.
- **MODE-2** Light mode is the default. The choice is kept in this browser, in `localStorage` under `accountable-mode` (`light` or `dark`), not in the database, so another browser starts in light mode. The saved mode is applied before the page first draws, so a dark page never flashes light on load or refresh. A missing or unknown value means light. If the browser can't store the choice, the button still switches the mode for the visit. The device's own dark mode setting is ignored (decision 17).
- **MODE-3** Everything follows the mode: every section and record page, the top bar, tables, the board, forms, dialogs, menus, pickers, charts and their tooltips, save and error messages, empty states and the "Not found" page. The browser's own controls (date inputs, scrollbars) follow it too, through `color-scheme`.
- **MODE-4** Light mode looks exactly as it did before dark mode was added, apart from the mode button and the focus ring inside solid fills (decision 19). Dark mode meets the same contrast rules (A11Y-3) and keeps every color in tokens ([Color](#color)).

### Tables (Organizations, Contacts, Deals)

- **TABLE-1** Each table has a search box above it. Typing filters the rows straight away, without pressing Enter, ignoring case and matching any part of the searched columns listed below.
- **TABLE-2** Clicking a column heading sorts by that column, clicking again reverses it, and the heading shows the direction. Text sorts A to Z ignoring case, money and dates sort by value, stage and status sort in pipeline order, and empty values go last in both directions.
- **TABLE-3** Each table has a "New organization", "New contact" or "New deal" button that opens the form.
- **TABLE-4** Each row has Edit and Delete actions, in a row menu that opens with a click or the keyboard. Clicking the row's name opens the record's page. Deleting from a row stays on the table.
- **TABLE-5** Rows are paged, 25 to a page by default, with a choice of 25, 50 or 100, and the count is shown: "Showing 1–25 of 412". Search and sort cover every row, not just the page.
- **TABLE-6** The search, sort, page, page size and filters are kept in the address, so refresh and back keep them.

| Table | Columns, in order | Searched | Default sort |
|---|---|---|---|
| Organizations | Name, Industry, Website, Contacts (count), Open deals (count), Open value | Name, industry, website | Name, A to Z |
| Contacts | Name, Status, Job title, Organization, Email, Phone | Name, email, phone, job title, organization name | Name, A to Z |
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Close date | Name, organization name, main contact name | Close date, soonest first |

### Organizations

- **ORG-1** Add, edit and delete organizations from the table, with the form in [Forms](#forms). Notes is a multi-line field, where Enter adds a new line.
- **ORG-2** An organization's page shows its details, its contacts (name, job title, status) and its deals (name, stage, value, close date), each linking to their pages. Deals are listed open first by close date (undated last), then closed deals newest first. It has Edit and Delete actions, "New contact" and "New deal" buttons that open the form with this organization filled in, and two figures: its open pipeline (the value of its open deals) and the value it has won, all time.

### Contacts

- **CON-1** Add, edit and delete contacts from the table. A new contact starts as a lead.
- **CON-2** Above the table, a filter chooses All, Leads, Qualified or Customers, each with its count. It works together with the search.
- **CON-3** A contact's page shows their details with a status badge, their organization as a link, the deals where they're the main contact (in the order in ORG-2), and their timeline (RULE-8). It has Edit, Delete and "Log activity" actions, and a "New deal" button that opens the deal form.

### Deals

- **DEAL-1** Add, edit and delete deals from the table.
- **DEAL-2** Late deals (RULE-7) show a "Late" badge beside the close date, in the table and on the deal's page.
- **DEAL-3** A deal's page shows its name, stage, value, probability, expected revenue, close date, organization and main contact (as links), and its timeline. It has Edit, Delete and "Log activity" actions, and a stage control that moves the deal to any stage, with the same results as a move on the board.
- **DEAL-4** In the deal form, choosing a stage fills in that stage's probability, which can then be changed. When the stage changes, the form saves the probability and close date it shows. Choosing an organization lists its contacts first in the main contact field. The close date is required when the stage is Won or Lost.
- **DEAL-5** The Deals table takes a stage filter from the address (`/deals?stage=won`), shown above the table as a removable chip ("Stage: Won ×").

### Pipeline

- **PIPE-1** The board has six columns in order: New, Qualified, Proposal, Negotiation, Won, Lost. Open columns show every open deal at that stage. Won and Lost show the deals whose `closed_at` is in the last 90 days, with a line at the bottom: "Deals closed more than 90 days ago are in Deals", linking to the Deals table filtered to that stage (DEAL-5).
- **PIPE-2** Above the board: the number of open deals, their total value and their expected revenue. Each column heading shows its stage name, the number of cards, its total value and its expected revenue. All of these update as soon as a card moves, before the save finishes.
- **PIPE-3** A card shows the deal name, organization, value, probability, close date and the main contact's name. A late card shows a "Late" badge. Clicking the card opens the deal's page.
- **PIPE-4** Dragging a card to another column changes its stage (RULE-2 to RULE-6); dragging it within a column changes its place. A drag starts after the pointer moves 5px, so a click still opens the deal. A card can be dropped at any point in a column, including an empty one, and a gap shows where it will land. After the drop, the card stays exactly there, including after a refresh (RULE-14). If the save fails, the card goes back and a message says so: "Couldn't move Acme renewal. Try again."
- **PIPE-5** Each column has a "+" button in its heading, labelled "Add deal to Proposal" and so on, that opens the new deal form with that stage chosen. The new card appears at the top of the column.
- **PIPE-6** Moving with the keyboard: focus a card, press Space to pick it up, use the arrow keys to move it between and within columns, Space to drop and Escape to cancel. A screen reader hears each step ("Picked up Acme renewal. Over Proposal, position 2 of 5."). Each card also has a "Move to" menu listing the other five stages, for anyone who prefers not to drag; choosing one moves the card to the top of that column.

### Activities

- **ACT-1** "Log activity" on a contact or deal opens the activity form: type (note, call or email), description, when it happened (defaulting to now), and an optional follow-up date.
- **ACT-2** Timeline entries show an icon for the type, the description, the date and time, and the follow-up date if there is one, with a "Done" checkbox. Entries from a deal shown on a contact's timeline name the deal, with a link. System entries are shown more quietly, with no actions. A timeline that can't load says so, with Try again.
- **ACT-3** User activities can be edited and deleted from their timeline entry. Deleting asks first.
- **ACT-4** Ticking "Done" on a follow-up, on a timeline or the dashboard, saves straight away and takes it off the dashboard's list. Unticking brings it back.

### Dashboard

The dashboard is the landing page at `/`: how sales are going at a glance. Its layout is in [Dashboard layout](#dashboard-layout).

- **DASH-1** Four headline figures, each with a short note:
  - Open pipeline, the total value of open deals: "N open deals".
  - Expected revenue (RULE-9): "N% of the open pipeline", or "No open deals".
  - Revenue won this month: "vs $X last month".
  - Win rate over the last 12 months, deals won ÷ (won + lost) as a percentage: "N won, M lost", or "No deals closed in 12 months" when nothing closed.
- **DASH-2** A line chart of revenue won by month and a bar chart of deals won by month, over the last 12 months (the first day of the month 11 months ago up to today), using `closed_at`. Months with nothing won show as zero. Hovering or focusing a point shows the month and its figure.
- **DASH-3** A sales funnel of the value reaching each stage (decision 3), New to Won, with each stage's value and the share of New's value that reached it. For each stage up to Negotiation, that's the open deals at that stage or later plus the deals won in the last 12 months; the Won row is the deals won in the last 12 months alone.
- **DASH-4** A pipeline visual: a block for each open stage, sized by its total value, with the value, count, share and expected revenue of each. Clicking a stage opens the Pipeline.
- **DASH-5** Recent activity: the 10 newest activities of any kind, each with its type icon, description, the contact or deal it belongs to (linked) and how long ago it happened ("2 hours ago").
- **DASH-6** Follow-ups, in two groups: Overdue and Next 7 days (RULE-13), each sorted by date, earliest first. Each shows the description, the contact or deal (linked), the due date and a "Done" checkbox. Overdue dates are marked in Raspberry.
- **DASH-7** Every figure on the dashboard comes from the database when the page opens, so a deal just won or a follow-up just logged shows straight away.
- **DASH-8** The two monthly charts each have a "View as table" control that shows the same figures as a table, for keyboard and screen reader users, and switches back with "View as chart". The funnel and the pipeline visual show every figure as text already.

### Deleting

- **DEL-1** Delete always asks in a dialog that names the record and says, with counts, what happens to linked records. Cancel is focused first. Examples:
  - Organization: "Delete Northwind Traders? Its 4 contacts and 3 deals will be kept, no longer linked to an organization."
  - Contact: "Delete Maria Lopez? This contact's 6 activities will be deleted. The 2 deals where they're the main contact will be kept, with no main contact."
  - Deal: "Delete Acme renewal? Its 9 activities, including stage changes, will be deleted."
  - Activity: "Delete this call from 3 Dec 2026?"
  - Parts with a count of zero are left out. If the counts can't be loaded, the dialog says so, offers Try again and won't delete.
- **DEL-2** After deleting from a record's own page, the app goes to that section's table.

### Forms

- **FORM-1** Add and edit open in a dialog over the current screen, titled "New deal", "Edit deal" and so on. Focus goes to the first field. Enter in a single-line field saves; Escape or Cancel closes without saving, asking "Discard your changes?" first if anything was changed. Editing sends only the fields that changed.
- **FORM-2** Required fields are marked "Required" in their label. Errors show under the field when it's left or when Save is pressed, in plain words. The backend checks the same rules with the same messages, and its errors show under the same fields, with focus moved to the first one.

  | Field | Message |
  | -------------------------------- | ----------------------------------------------------- |
  | Any required name | Enter a name |
  | Email | Enter an email address like name@company.com |
  | Website | Enter a web address like company.com |
  | Value | Enter a value of $0 or more |
  | Probability | Enter a probability from 0 to 100 |
  | Stage | Choose a stage |
  | Status | Choose a status |
  | Close date of a Won or Lost deal | Enter the close date |
  | Activity description | Enter a description |
  | Activity time | Enter when it happened |
  | Text over its length | Use 200 characters or fewer (with that field's limit) |

  An email is something, `@`, something, a dot, something, with no spaces. A website is an optional `http://` or `https://`, one or more dotted labels, a top-level part of two letters or more, and an optional path. Both ignore case.
- **FORM-3** Links to other records (organization, main contact) use a searchable picker that works with the keyboard, with a "None" option.
- **FORM-4** Money fields take dollars, with or without commas, and show the `$` sign inside the field. Probability takes 0 to 100 with a `%` sign. Dates use the browser's own date inputs, and "when it happened" its date-and-time input.

### Empty states

- **EMPTY-1** Every list, table, board column, timeline and dashboard panel has an empty state that says what's missing and what to do next, with a button where one makes sense. A search with no matches says so and offers to clear the search. Examples:
  - Deals table: "No deals yet. Add your first deal to start your pipeline." [New deal]
  - Search: "No contacts match "smth"." [Clear search]
  - Pipeline column: "No deals in Proposal." [+ Add deal]
  - Won column: "No deals won in the last 90 days."
  - Timeline: "Nothing logged yet. Log a call, email or note to keep track." [Log activity]
  - Follow-ups: "No follow-ups due. You're up to date."
  - Charts: "No deals won in the last 12 months." with the empty axes still drawn.

### Keyboard and accessibility

- **A11Y-1** Every action, including moving a deal to another stage or place on the board, can be done with the keyboard alone, in a sensible tab order. Focus is always visible (see [Focus](#focus)).
- **A11Y-2** Dialogs keep focus inside while open and return it to the button that opened them when they close.
- **A11Y-3** All text meets WCAG AA, in both modes: 4.5:1 for normal text, 3:1 for large text, icons and chart marks. Status, stage and late information never rely on color alone; each has a text label.
- **A11Y-4** The page has one `h1` per screen, landmarks for the top bar and main content, labels on every field and icon button, and a "Skip to content" link as the first thing focused.

### Sample data and reset

- **SEED-1** When the database file doesn't exist, the backend creates it and fills it with sample data before it starts serving, so every screen looks alive the first time.
- **SEED-2** The sample data is made-up and realistic, with no real companies:
  - 12 organizations across at least six industries (such as software, manufacturing, healthcare, retail, logistics, finance).
  - 40 contacts: 16 leads, 12 qualified and 12 customers. Every main contact of a won deal is a customer.
  - 40 deals: 6 New, 6 Qualified, 5 Proposal and 5 Negotiation, with close dates over the next four months and three or four late across at least two stages; 13 Won, with at least one in each of the last 12 months and at least three in the last 90 days; 5 Lost, with at least two in the last 90 days.
  - About 120 activities: about 85 user activities across every contact and most deals, with 4 to 6 follow-ups due today or in the next 7 days, 3 overdue and 5 done; the rest are the system entries the deals' history implies.
- **SEED-3** All sample dates are relative to the day the data is made, so it never looks stale. The data is the same every time for a given day (fixed random seed), so tests can rely on it.
- **SEED-4** `npm run seed` deletes all data and loads the sample data. It asks "This deletes all your data and loads the sample data. Type yes to continue." and does nothing unless the answer is `yes`; `npm run seed -- --yes` skips the question. It deletes rows in one transaction rather than the file, so it works while the app is running, on every platform; a refresh shows the new data.
- **SEED-5** `npm run seed -- --large` loads a large set for speed checks: about 50 organizations, 400 contacts, 1,000 deals (about 60% open) and 5,000 activities.

### Setup and running

- **RUN-1** `npm run dev` on a fresh copy, with only Node (24 or later) and uv installed, installs everything it needs the first time (npm packages, Python and Python packages), creates the database, starts the backend and the frontend, and prints the address to open: `http://localhost:5173`. Later runs skip what's already installed. It works the same on Mac, Linux and Windows. If Node is too old or uv is missing, it says so in plain words. It doesn't reload the backend when code changes; a developer restarts it.
- **RUN-2** After the first run, Accountable works without an internet connection. Fonts and icons are installed as packages and served by the app.
- **RUN-3** Ctrl+C in the terminal stops the backend and frontend together, leaving no process behind.
- **RUN-4** `npm test` runs the type checks and every unit and end-to-end test, stopping at the first failure. It needs nothing else running, can run alongside `npm run dev`, and never touches the user's database.

### Speed

- **PERF-1** With the large data set (SEED-5) on a typical laptop: each section opens in under 1 second, searching and sorting a table respond in under 100 ms per keystroke or click, a card dropped on the board settles at once with the totals updated, and the dashboard's figures load in under 500 ms.

## 5. Architecture

The technology is set out in `docs/TECH_STACK.md`.

```
Browser (React app, port 5173)
   │  /api/*  (Vite proxies to the backend in development)
   ▼
FastAPI backend (127.0.0.1:8000)  ──  SQLAlchemy Core  ──  SQLite file data/accountable.db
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
  schemas.py            Pydantic request and response models, validation messages
  seed.py               sample data and the large data set
  migrations/           Alembic, configured in code
backend/tests/          pytest
frontend/               React, Vite, TypeScript
  index.html            applies the saved mode before the app loads (MODE-2)
  src/api/              typed API client and TanStack Query hooks
  src/lib/              formatting, rules and validation shared by the pages
  src/pages/            one folder per section
  src/components/       shared parts: tables, forms, dialogs, badges, timeline, charts
  src/styles/           design tokens for both modes and global styles
e2e/                    Playwright tests
data/                   the database file (git-ignored)
```

The code is grouped by layer. If new areas such as quotes and invoices make the shared files large, it gets regrouped by area.

### Backend

- **FastAPI** with **Pydantic** models for every request and response. All routes are under `/api`. The backend listens on `127.0.0.1` only, so nothing outside the computer can reach it.
- **SQLAlchemy Core** table definitions and queries, no raw SQL and no ORM models. The one exception is the `PRAGMA` connection settings below. Foreign keys are on (`PRAGMA foreign_keys=ON`), with `ON DELETE SET NULL` for organization and main contact links and `ON DELETE CASCADE` for activities. WAL mode and a busy timeout let a reset run while the app reads. `CHECK` constraints cover stage, status, kind, the probability range, `value_cents >= 0` and exactly one of `contact_id` and `deal_id`. Indexes on every foreign key, `deals(stage, board_position)`, `deals(closed_at)`, `activities(occurred_at)` and `activities(follow_up_date, follow_up_done)`.
- **Alembic** creates and updates the tables, so later changes have a path that keeps the user's data. The app runs the migrations on startup.
- Each request runs in one transaction. A move, a stage change and its timeline entries are saved together or not at all.
- The database path comes from `ACCOUNTABLE_DB_PATH`, defaulting to `data/accountable.db`. Tests set their own.
- `clock.today()` and `clock.now()` use the computer's local time. Tests replace them to fix the date. Date-times are stored as local time without an offset, and the API adds the computer's offset when sending them.
- Dashboard figures are computed in SQL aggregates, not Python loops over every row.

### API

All bodies are JSON. Money is sent as `value_cents`. Dates are `YYYY-MM-DD`; date-times are ISO 8601 with the local offset. Validation errors return `422` with `{"errors": {"field": "message"}}`, using the messages in FORM-2. A missing record returns `404`.

| Method and path | What it does |
|---|---|
| `GET /api/health` | `{"ok": true}`, for the scripts and tests to wait on |
| `GET /api/organizations` | All organizations, each with contact count, open deal count and open value |
| `POST /api/organizations` | Create |
| `GET /api/organizations/{id}` | One organization with its contacts and deals |
| `PATCH /api/organizations/{id}` | Update the fields given |
| `GET /api/organizations/{id}/delete-impact` | `{contacts, deals}` counts for the confirm dialog |
| `DELETE /api/organizations/{id}` | Delete (RULE-10) |
| `GET /api/contacts` | All contacts, with organization name |
| `POST`, `GET /{id}`, `PATCH /{id}`, `DELETE /{id}` | As above. The single contact includes their organization and deals. `PATCH` applies RULE-6 if the status changes |
| `GET /api/contacts/{id}/delete-impact` | `{activities, deals}` |
| `GET /api/contacts/{id}/timeline` | RULE-8, newest first. Entries from a deal carry `deal: {id, name}` |
| `GET /api/deals` | All deals, with organization and main contact names and `is_late` |
| `POST`, `GET /{id}`, `PATCH /{id}`, `DELETE /{id}` | As above. `POST` and `PATCH` apply RULE-1 to RULE-6 and RULE-14 |
| `GET /api/deals/{id}/delete-impact` | `{activities}` |
| `GET /api/deals/{id}/timeline` | Newest first |
| `GET /api/pipeline` | `today`, the overall totals (count, value and expected revenue of open deals) and six columns, each with its stage, count, value, expected revenue and cards in board order: open deals and those closed in the last 90 days |
| `POST /api/deals/{id}/move` | `{stage, position}`: put the deal at that place in that stage's column (RULE-14), the position clamped to the column's length, and apply the stage rules. Returns the updated deal and the same totals |
| `POST /api/activities` | Create a user activity on a contact or deal |
| `PATCH /api/activities/{id}` | Update a user activity, including `follow_up_done`. System entries return `409` |
| `DELETE /api/activities/{id}` | Delete a user activity. System entries return `409` |
| `GET /api/dashboard` | `today` and every dashboard figure in one response: headline figures with the counts behind their notes, 12 months of won revenue and counts, funnel, pipeline by stage, recent activity, overdue and upcoming follow-ups |

The delete-impact counts come from the same queries the delete relies on. `today` in the pipeline and dashboard responses keeps the screen and the backend on the same date.

The list endpoints return every row, which is a few hundred kilobytes even with the large data set, and the frontend searches, sorts and pages them. If the data grows well past that size, these move to server-side paging without changing the screens.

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
| Searchable picker | cmdk |
| Forms and validation | React Hook Form with Zod |
| Save and error messages | Sonner |
| Icons | Lucide |
| Fonts, served locally | Fontsource (`@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono`) |
| Dates | date-fns |

Styling is CSS Modules with design tokens as CSS custom properties in `src/styles/tokens.css`, so every color, size and radius in [Visual design](#6-visual-design) has one source. Components use tokens only, never color values of their own. `tokens.css` sets each color token twice: the light value on `:root`, and the dark value on `:root[data-mode="dark"]`, together with `color-scheme: light` or `dark`. A small inline script in `index.html` reads the saved mode and sets `data-mode` on the `<html>` element before the app's code and styles load (MODE-2); the mode button then changes the same attribute and the saved value. Charts read their colors from the tokens at runtime and redraw when the mode changes. Save and error messages (Sonner) take their colors from tokens too. No library is added for dark mode.

After any save, the affected queries refresh (the record, its table, its timeline, the pipeline and the dashboard). Board moves update the cache first, so the card, its probability, close date, late badge and the totals move at once, then roll back if the save fails.

### Commands

| Command | What it does |
|---|---|
| `npm run dev` | `scripts/dev.mjs`, using only Node's built-in modules so it runs before anything is installed: checks Node and uv, runs `npm install` if packages are missing or out of date, `uv sync --frozen`, then starts uvicorn and Vite together with labelled output. Ports come from `ACCOUNTABLE_API_PORT` (8000) and `ACCOUNTABLE_WEB_PORT` (5173) |
| `npm test` | The TypeScript type checks, Vitest, pytest, then Playwright, stopping at the first failure. `npm run test:unit` skips Playwright; `npm run test:e2e` runs only Playwright |
| `npm run seed` | Resets the database to the sample data (SEED-4, SEED-5) |

### Testing

- **Backend (pytest):** every business rule in section 3, each with the date fixed through `clock`; validation messages; delete results and counts; the dashboard figures against a small known data set; the 90-day board window; the sample data's counts and spread.
- **Frontend (Vitest with Testing Library):** money and date formatting, late and follow-up logic shown in the UI, form validation, table search and sort, the totals recalculated after a move, empty states, and reading and saving the mode (including a missing, unknown or unstorable value). The validation messages are checked word for word on both sides.
- **End to end (Playwright Test, installed Google Chrome):** starts its own backend and frontend on test ports (8100 and 5273) with a fresh test database in `e2e/.tmp/`, and fails on any console error or warning. Covers every section and action above, including keyboard use, axe accessibility checks on every page and every empty state in both modes, the contrast of focus rings (which axe can't see) in both modes, and the speed checks on the large data set. For dark mode it also proves that the mode button switches the mode and the choice survives a reload (MODE-1, MODE-2), and that the computed light-mode colors of the page, panels, ink, buttons, badges and chart marks are the same values as before dark mode was added (MODE-4).
- **By hand:** passing tests is necessary but not enough. Before a change is called done, someone uses it end to end in a real browser, the way a salesperson would, checking each screen by eye with no errors in the browser's console. The checks that can't run in `npm test` (RUN-1 to RUN-4) are recorded in `docs/STATUS.md`.

## 6. Visual design

The look follows Accountable's brand guidelines in `docs/BRAND.md`, which take priority over any general design guidance. It comes in a light mode and a dark mode, is designed for a laptop or desktop screen, and is called "Midnight hero" (decision 8). Each of the two main screens opens on one large rounded Midnight panel holding the screen's title and its most important figures, so the big picture comes first. Everything below it is panels on the page, with ink and the brand colors used for meaning (stages, statuses, charts) rather than decoration. Other sections (Deals, Contacts, Organizations and the record pages) use the ordinary panels only, with the title on the page, so the Midnight panel stays special to the dashboard and the pipeline.

In **light mode**, panels are white on a cool grey page, with Midnight ink. In **dark mode**, panels are black on a deep teal page (`#04232E`), with Sea Mist ink, as `docs/BRAND.md` sets out. The Midnight panel and everything inside it look the same in both modes (decision 13). In dark mode it's the lightest surface on the screen. Below, "panel" means white in light mode and black in dark mode, and each token name stands for whichever value the current mode gives it.

### Color

Brand colors, with darker shades for text and fine marks so they meet AA on white and on the light page (decision 1), and lighter shades so they meet AA on black and on the dark page (decision 15). Light ratios are against white, then `#F0F4F5`. Dark ratios are against black, then `#04232E`, then Midnight `#073B4C`, the raised surface for menus and secondary buttons (decision 14). A token with one value is the same in both modes.

| Token | Light | Dark | Use | Contrast, light | Contrast, dark |
|---|---|---|---|---|---|
| `--page` | `#F0F4F5` | `#04232E` | Page background; hover tint for table rows and follow-ups; tracks | | |
| `--panel` | `#FFFFFF` | `#000000` | Panels, cards, dialogs, table rows, the top bar, unticked checkboxes | | |
| `--raised` | `#FFFFFF` | Midnight `#073B4C` | Things that float or press over a panel: secondary buttons, menus, pickers, the stage control's list and chart tooltips outside the Midnight panel | | |
| `--ink` | Midnight `#073B4C` | Sea Mist `#CDD8DB` | Headings, body text, primary icons | 12.1, 10.9 | 14.4, 11.2, 8.3 |
| `--ink-muted` | `#52707A` | `#8FA4AB` | Secondary text, labels, axis text, timestamps | 5.3, 4.8 | 8.1, 6.3, 4.6 |
| `--line` | `#DCE5E8` | `#1E3D48` | Table row dividers, the timeline rail and chart grid lines only, never panel outlines | | |
| `--field-border` | `#8FA4AB` | `#6A8790` | The 1px border of inputs, selects and pickers | 2.6, 2.4 | 5.5, 4.3, 3.2 |
| `--strong` | Midnight `#073B4C` | Sea Mist `#CDD8DB` | The strongest neutral fill: the current section, the chosen filter or activity type, the stage chip, the skip link, and the Won stage (decision 16) | | |
| `--on-strong` | `#FFFFFF` | Midnight `#073B4C` | Text and icons on `--strong` | 12.1 | 8.3 |
| `--sea-green` | `#06D6A0` | | Primary button fill (Midnight text, 6.4), New stage, large fills | | |
| `--sea-green-hover` | `#05C793` | | Primary button hover | | |
| `--sea-green-ink` | `#047F5F` | `#3DE0B4` | Sea Green text and small icons; ticked checkbox fill, with a `--panel` check (5.0 light, 12.5 dark) | 5.0, 4.5 | 12.5, 9.7, 7.2 |
| `--sea-green-mark` | `#049F77` | `#06D6A0` | Sea Green chart lines and small marks | 3.4, 3.0 | 11.1, 8.7 |
| `--marigold` | `#FFC145` | | Qualified stage and status fills (Midnight text, 7.5) | | |
| `--marigold-ink` | `#976400` | `#FFD27A` | Marigold text | 5.1, 4.6 | 14.8, 11.5, 8.5 |
| `--marigold-mark` | `#BF8000` | `#FFC145` | Marigold chart marks | 3.3, 3.0 | 13.0, 10.1 |
| `--coral` | `#F78C6B` | | Proposal stage and Lead status fills (Midnight text, 5.1) | | |
| `--coral-ink` | `#CD390B` | `#F9A68C` | Coral text | 5.0, 4.5 | 10.9, 8.5, 6.2 |
| `--coral-mark` | `#F3592A` | `#F78C6B` | Coral chart marks | 3.4, 3.0 | 8.9, 6.9 |
| `--cerulean` | `#118AB2` | | Links in large text, focus ring, chart marks, the outline on a highlighted menu item | 4.0, 3.6 | 5.3, 4.1, 3.05 |
| `--cerulean-ink` | `#0F789B` | `#5CBDDF` | Links and Cerulean text at normal size | 5.0, 4.5 | 9.8, 7.6, 5.6 |
| `--cerulean-fill` | `#0F789B` | | Fill behind small white text: the Negotiation stage | 5.0 with white | |
| `--raspberry` | `#EF476F` | | Late and Overdue markers, chart marks | 3.6, 3.3 | 5.8, 4.5, 3.3 |
| `--raspberry-ink` | `#D91342` | `#F58BA3` | Raspberry text, such as error messages, the Delete menu item and late close dates | 5.1, 4.6 | 9.1, 7.1, 5.2 |
| `--raspberry-fill` | `#D91342` | | Fill behind small white text: the Late badge, the overdue count chip, the Lost stage and the destructive button | 5.1 with white | |
| `--raspberry-fill-hover` | `#C01039` | | Destructive button hover | | |
| `--midnight` | `#073B4C` | | The Midnight panel, the brand mark | | |
| `--white` | `#FFFFFF` | | White text on fills, and the white tooltip and table inside the Midnight panel | | |
| `--sea-mist` | `#CDD8DB` | | Secondary text, labels and axis text on Midnight panels | 8.3 on Midnight | |
| `--mist-08` | Sea Mist at 8% (`rgb(205 216 219 / 8%)`) | | Tiles inside a Midnight panel, such as the headline figures | | |
| `--mist-14` | Sea Mist at 14% | | Grid lines inside a Midnight panel | | |

The "+" buttons on the board's column headings sit on a stage fill, not on the page, so they're the same in both modes: a 12% Midnight circle (20% on hover, `--wash-on-light`) on the light fills, a 16% white circle (26% on hover, `--wash-on-dark`) on the dark fills. Won's fill is `--strong`, which is dark in light mode and light in dark mode, so its "+" and the × on the stage chip use `--wash-on-strong`: white at 16% (26% on hover) in light mode, Midnight at 12% (20% on hover) in dark mode. Other washes on the board are tokens with a value for each mode: a column being dragged over (`--wash-column-over`, Midnight at 4% / Sea Mist at 4%), the gap where a card will land (`--wash-drop-gap`, Midnight at 8% / Sea Mist at 8%) and the note box in an empty or closed column (`--wash-note`, white at 55% / black at 40%).

Tints for badge backgrounds and hover states, always with the matching `-ink` color as text. In light mode each brand color is mixed with white at 8% (decision 10); in dark mode, with black at 16%. Every `-ink` text meets AA on its tint in both modes, as does `--ink-muted` (6.1 or more in dark).

| Tint | Light | Dark |
|---|---|---|
| `--tint-sea-green` | `#EBFCF7` | `#01221A` |
| `--tint-marigold` | `#FFFAF0` | `#291F0B` |
| `--tint-coral` | `#FEF6F3` | `#281611` |
| `--tint-cerulean` | `#ECF6F9` | `#03161C` |
| `--tint-raspberry` | `#FEF0F3` | `#260B12` |
| `--tint-strong` | `#EBF0F1` (Midnight) | `#212323` (Sea Mist) |

**On Midnight panels** only three colors are used for text and marks, in both modes: white for main figures and headings (12.1:1), `--sea-mist` for everything secondary (8.3:1), and the full brand Sea Green `#06D6A0` for the one figure or line that should stand out (6.4:1). Cerulean and Raspberry are never used on Midnight, because they fall below 3:1 on the tiles. These come from the tokens that don't change with the mode (`--white`, `--sea-mist`, `--sea-green`, `--midnight`), never from `--ink` or `--panel`. The two white islands inside the Midnight panel, the revenue chart's tooltip and its "View as table" box, set `--ink`, `--ink-muted` and `--line` back to their light values (the `.light-surface` scope in `tokens.css`), so they read the same in both modes.

**Stage colors** (decision 2): New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean, Won `--strong` (Midnight in light mode, Sea Mist in dark mode), Lost Raspberry. They appear as solid column headings on the board, as dots and tints in stage badges, and as fills in the pipeline visual and the funnel, always next to the stage name. Where a stage color carries small white text, it uses its darker shade: Negotiation `--cerulean-fill`, Lost `--raspberry-fill`. Sea Green, Marigold and Coral always carry Midnight text, and Won carries `--on-strong`. The fills are the same in both modes, apart from Won; badge dots and thin marks use the `-mark` shade of the mode, and Won's mark is `--strong`.

**Status colors** (three side by side): Lead Coral, Qualified Marigold, Customer Sea Green, as tinted badges with the status name.

**Messages** (Sonner) use three tokens: `--toast-bg`, `--toast-border` and `--toast-text`. In light mode they're Sonner's own light colors, as before dark mode (`#FFFFFF`, `#EDEDED`, `#171717`), so light mode doesn't change. In dark mode they're black, `--line` and Sea Mist (14.4:1).

**Shadows** in light mode are Midnight at low opacity, as in [Shape, space and depth](#shape-space-and-depth). In dark mode they're black at higher opacity so they still show on the dark page: panels `0 1px 2px rgb(0 0 0 / 30%), 0 4px 16px rgb(0 0 0 / 30%)`, hover `0 2px 4px rgb(0 0 0 / 40%), 0 8px 24px rgb(0 0 0 / 40%)`, lifted `0 12px 32px rgb(0 0 0 / 60%), 0 4px 8px rgb(0 0 0 / 40%)`. The dialog overlay is Midnight at 40% in light mode and at 70% in dark mode, which lifts the page behind a black dialog so the dialog's edges show (decision 14).

**Charts:**

- **Revenue won** sits inside the dashboard's Midnight panel and is the same in both modes. It's full width and about 260px tall. The line is Sea Green, 3px, with round joins. Below it, a Sea Green area fill fades from about 30% to nothing, the one gradient in the app. Points are Midnight circles with a Sea Green ring; the current month's point is solid Sea Green with a white ring and a dotted guide line down to the axis. The highest month is labelled with its figure in Sea Green. Grid lines are Sea Mist at 14%, axis labels Sea Mist in JetBrains Mono 12px (`$0` to `$100k`), month labels in Instrument Sans with the current month in white, 600. Hovering or focusing a point shows a white tooltip with the month, the number of deals and the revenue in Midnight.
- **Deals won** is a panel with the 12-month total as a large figure ("13 deals won since January") above `--sea-green-mark` bars, `--line` grid lines, `--ink-muted` axis labels and the current month's label in `--ink`, 600. Its tooltip is `--raised` with `--ink` text, and the hover band behind a bar is `--page`.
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
- Panels have no outline. They stand off the page with a soft shadow: `0 1px 2px rgb(7 59 76 / 6%), 0 4px 16px rgb(7 59 76 / 6%)` in light mode, and the black shadows in [Color](#color) in dark mode. A card being dragged lifts with a larger shadow and a slight tilt.
- No borders on one edge of a panel or card, and no line across the top of the page. The top bar is a panel with the same radius and shadow, set inside the page padding. Late cards are marked with a badge, not a colored edge.
- Content width up to 1440px, centered. Designed for screens 1280px wide and up; it stays usable down to 1024px. The board's six columns share the width equally with 16px gaps (decision 9) and never get narrower than 200px; below that, the board scrolls sideways.

### Focus

Every focusable element shows a 2px Cerulean ring with a 2px gap (`outline: 2px solid var(--cerulean); outline-offset: 2px`), on keyboard focus only (`:focus-visible`), in both modes. Cerulean against white is 4.0:1, above the 3:1 needed; in dark mode it's 5.3:1 against black, 4.1:1 against the page and 3.05:1 against the Midnight raised surface. Inside a Midnight panel the ring is Sea Green instead (6.4:1), because Cerulean is too close to Midnight there. Inside a solid fill, where the ring is drawn on the fill itself (the "+" on a board column heading, the × on the stage chip), the ring takes the fill's text color: Midnight on Sea Green, Marigold and Coral, white on Negotiation and Lost, and `--on-strong` on Won and the stage chip (decision 19).

### Components

- **Buttons:** primary is Sea Green with Midnight text, 600, with a leading icon; on the dashboard and pipeline it sits at the top right of the Midnight panel ("New deal"). Secondary is `--raised` with `--ink` text and a soft shadow: white with Midnight text in light mode, Midnight with Sea Mist text in dark mode. Quiet buttons are text only, in `--cerulean-ink` on a panel (with a `--tint-cerulean` hover) and in Sea Mist on Midnight; "View as table", "Open pipeline" and the mode button are quiet buttons with an icon. Destructive is `--raspberry-fill` with white text (`--raspberry-fill-hover` on hover); primary hovers to `--sea-green-hover`. Heights 36px (default) and 32px (quiet and in tables). Each screen has at most one primary button.
- **Badges and chips:** stage and status badges are tinted pills with a colored dot and the name. Late is a solid `--raspberry-fill` pill with white text, 12px, 600: "Late". Counts beside a group heading are small round chips in JetBrains Mono: solid `--raspberry-fill` with white text for overdue, `--page` with `--ink-muted` text otherwise.
- **Tables:** a panel; header row in 12px, 600, `--ink-muted`; rows 48px high with `--line` dividers between them; hover tints the row with `--page`. Numbers right-aligned in JetBrains Mono.
- **Board columns:** untinted, straight on the page background. Each column starts with a solid stage-colored heading pill, 40px tall and fully rounded, with the stage name (14px, 600), the card count in JetBrains Mono and a round 28px "+" button at the right (a 12% Midnight circle on the light pills, a 16% white circle on the dark ones; Won's pill is dark in light mode and light in dark mode). Under the pill, a line with the column's total value in JetBrains Mono at the left and "Expected $47,125" at the right in `--ink-muted`. Cards follow, 12px apart. Won and Lost end with the note "Deals closed more than 90 days ago are in Deals", with Deals as a link, underlined.
- **Pipeline cards:** `--panel`, 10px radius, soft shadow, 12px padding, and a grab cursor; hover deepens the shadow. A late card has the Late pill at the top. Then the deal name in 14px, 600; the organization with a small building icon and the main contact with a small person icon, both 13px `--ink-muted`; and a footer with the value in JetBrains Mono 14px, 600 and the probability in 12px `--ink-muted` at the left, and the close date in JetBrains Mono 12px at the right, in `--raspberry-ink` 600 when the deal is late.
- **Headline figure tiles** (inside the Midnight panel): `--mist-08` background, 12px radius, 20px padding. A Sea Mist label with a small icon, the figure in JetBrains Mono 32px, 600 in white, and a Sea Mist note below with its numbers in white ("vs $74,800 last month"). Revenue won this month is the one figure in Sea Green.
- **Pipeline by stage:** four stage blocks side by side, 8px apart, each as wide as its share of the open value, with a minimum width so a small stage stays readable, at least 144px tall, 12px radius, filled with the stage color. Each block shows the stage name at the top and the value at the bottom, both 24px, 600 (the value in JetBrains Mono). Under each block: "6 deals · 18%" and "Expected $14,200" in `--ink-muted`. Clicking a block opens the Pipeline.
- **Funnel:** one row per stage, New to Won. Each row has the stage dot and name at the left and the value and its share of New at the right, above a 32px track in `--page` with the stage-colored bar centered in it, as wide as its share. A footer note in a `--page` box sums it up: "40% of the value that entered New was won."
- **Follow-ups:** two groups, Overdue and Next 7 days, each with a count chip. Each row has a checkbox, the description, the linked deal or contact below it in `--cerulean-ink` with a small icon, and the date at the right in JetBrains Mono (overdue dates in `--raspberry-ink`, 600). Rows tint with `--page` on hover.
- **Timeline and recent activity:** a vertical list with a 32px type icon in a tinted circle for each entry (call Sea Green, email Cerulean, note Marigold, system entries `--page` with a muted icon), joined by a 2px `--line` rail. Each entry has the description (system entries in `--ink-muted`), the linked deal or contact below it in `--cerulean-ink`, and the time at the right in 12px `--ink-muted` ("2 hours ago").
- **Dialogs:** `--panel`, 16px radius, 560px wide for forms, over a Midnight overlay (40% in light mode, 70% in dark mode).
- **Menus and pickers** (row menus, the record picker, the stage control's list, "Move to"): `--raised` with the lifted shadow, `--ink` text, and the highlighted item in `--tint-cerulean` with a Cerulean outline. Destructive items are in `--raspberry-ink`.
- **Form fields:** `--panel` with a 1px `--field-border`, `--ink` text, Cerulean border on focus and `--raspberry-ink` border with an error. Checkboxes are `--panel` with a `--ink-muted` border, and `--sea-green-ink` with a `--panel` check when ticked.
- **Messages:** Sonner's box at the bottom right, in `--toast-bg` with a 1px `--toast-border` and `--toast-text`.

### Layout

**Top bar:** a panel, 64px tall, 16px radius, inside the page padding. At the left, the brand mark (a 32px Midnight square with 8px radius holding a Sea Green check) and "Accountable" in Instrument Sans 18px, 600. In the middle, the five section links as a segmented control: a `--page` track with 4px padding holding the links (14px, 500, `--ink-muted`), with the current section as a solid `--strong` pill with `--on-strong` text (Midnight and white in light mode, Sea Mist and Midnight in dark mode). At the right, the mode button (MODE-1): a quiet 32px button with a moon icon and "Dark mode" in light mode, a sun icon and "Light mode" in dark mode.

**Other section pages** (Deals, Contacts, Organizations) start with the title on the page, a one-line description in `--ink-muted`, and the page's main action at the right, then a panel with the table.

**Record pages:** two columns. The left (about a third) is a details panel with the fields, Edit and Delete. The right holds linked records and the timeline, with "Log activity" at the top of the timeline.

#### Dashboard layout

1. The top bar.
2. **The Midnight panel**, full width:
   - At the top: "Dashboard" in white, the serif accent line in Sea Mist below it, and at the right today's date in JetBrains Mono ("Wednesday 2 December 2026") and the "New deal" button.
   - A row of four headline figure tiles (DASH-1).
   - The revenue won line chart across the full width, with its title, the 12-month total ("$511,550 won from January to December 2026"), a legend and "View as table".
3. A row of panels: pipeline by stage (8 of 12 columns) beside deals won by month (4 columns).
4. A row of three equal panels: the funnel, follow-ups, and recent activity.

#### Pipeline layout

1. The top bar.
2. **A slimmer Midnight panel**, full width: "Pipeline" in white with "Drag a card to change its stage or its place in a column." in Sea Mist below it; at the right, three `--mist-08` tiles for open deals, total value and expected revenue (JetBrains Mono 24px, white, with expected revenue in Sea Green), and the "New deal" button.
3. The six columns side by side, sharing the width (decision 9). Each column grows with its cards and the page scrolls; a column longer than the window scrolls on its own.

### Tone

Plain business English, short labels, no exclamation marks, no jargon. Buttons say what they do ("Save deal", "Delete contact", "Log activity"). Messages are short and factual ("Deal moved to Negotiation", "Couldn't save the deal. Try again."). Money always has its currency.

## 7. Design decisions

Points that needed a choice, with the reason for each. The sections above already follow them.

1. **Brand colors and WCAG AA.** White text on Cerulean is 3.96:1 and white on Raspberry is 3.62:1, below the 4.5:1 that normal-size text needs. Sea Green, Marigold and Coral on white are 1.6 to 2.4:1, too faint even for chart lines and icons, which need 3:1. So the brand colors are used for fills and large shapes, and the darker shades in [Color](#color) are used for any text, small icons, chart lines and small white-text badges. The colors still read as the brand.
2. **Six stages, five brand colors.** The brand gives a color order for up to five things side by side. The four open stages take Sea Green, Marigold, Coral and Cerulean in that order. Won uses the strongest neutral, as the finished state: Midnight in light mode and Sea Mist in dark mode (decision 16). Lost uses Raspberry. Sea Green then means "New", not "won", so the revenue charts use Midnight and Sea Green for won money, never the stage colors.
3. **What the funnel measures.** For each stage, the total value of the open deals at that stage or later, plus the deals won in the last 12 months. Lost deals are left out, because the app doesn't record how far they got.
4. **Reopening keeps the close date.** A deal reopened after closing keeps the date it closed. That date is usually in the past, so the deal shows as late until the close date is edited, which prompts the salesperson to set a new expected date.
5. **Any status change goes in the timeline.** Every change of a contact's status writes a timeline entry, whether winning a deal made it or it was made by hand in the edit form, so the timeline stays complete. Likewise, a stage change made in the deal form records a "Moved from" entry, just as a drag on the board does.
6. **Tables page their rows.** To stay quick with 1,000 deals, tables show 25 rows a page, with a choice of 25, 50 or 100, rather than one long scrolling list. Searching and sorting still cover every row.
7. **"Today" is the computer's local date.** Late deals, follow-ups, the 90-day window on Won and Lost, and the 12-month charts all use the local date of the computer running Accountable. The backend reads the date through one function, so tests can set it. Clocks changing for summer time aren't handled specially.
8. **The look is "Midnight hero".** Three mockups of the dashboard and pipeline were made: Airy (calm and spacious), Midnight hero (a dark panel leads each screen) and Bento ledger (dense and figure-led). Midnight hero was chosen because it looked the best of the three. Section 6 describes it in full.
9. **Board columns share the width.** Six 280px columns don't fit on a 1440px screen, so the six columns share the content width equally, about 216px each at 1440px.
10. **Tints are 8%, not 15%.** At 15%, the `-ink` text on badge and hover tints fell just short of WCAG AA, so the tints are mixed at 8%.
11. **Board positions count visible cards.** Won and Lost show only the last 90 days, so a position on screen isn't a position in the table. Moves count only the cards shown and renumber whole columns in one transaction, rather than using fractional positions, which drift and need cleaning up.
12. **No server-side search, sort or paging yet.** The full lists are small enough to search, sort and page in the browser, and the screens don't change if this moves to the server later.
13. **Dark mode keeps the Midnight panel.** `docs/BRAND.md` gives dark mode a `#04232E` page with black panels and cards. The Midnight panel that leads the dashboard and the pipeline stays Midnight, with the same text, tiles and revenue chart, so it's the lightest surface on a dark screen and still leads it. Everything inside it uses tokens that don't change with the mode, so there's one version of it to build and check.
14. **A raised surface for things that float.** Light mode separates menus, pickers, tooltips and secondary buttons from white panels with shadows, which hardly show on black. In dark mode they're Midnight instead (`--raised`), which stands off black panels and the dark page. Dialogs stay black, as the brand asks for panels, and the overlay behind them is stronger (Midnight at 70%), so it lifts the page and the dialog's edges show. Text on the Midnight surface was checked too: `--ink-muted` is 4.6:1 and the focus ring 3.05:1, both just above the minimum.
15. **Separate shades for text and for white-text fills.** In light mode one darker shade (`-ink`) serves as Cerulean and Raspberry text and as the fill behind small white text. Dark mode needs lighter text shades, but those can't carry white text, so the fills got their own tokens (`--cerulean-fill`, `--raspberry-fill`), with the same values in both modes. The dark `-ink` shades are lightened as the brand asks, and the dark `-mark` shades are the brand colors themselves, which are 3:1 or more on black and on the dark page.
16. **Won and selected states use the strongest neutral.** Midnight on black is 1.7:1, so a Midnight Won column, current section pill or chosen filter would disappear in dark mode. They use `--strong`, which is Midnight in light mode and Sea Mist in dark mode, with `--on-strong` text (8.3:1 in dark).
17. **The mode is kept in the browser.** Accountable has one user on one computer, so `localStorage` is enough, needs no backend change and can be read before the page draws, so dark mode never flashes light. A choice saved in the database would follow the user to another browser, but it would need a new route and migration, and the page would draw before the choice arrived. The device's own dark mode setting isn't followed in this change, so light stays the default until the user picks dark.
18. **Light-mode messages keep Sonner's colors.** Save and error messages have always used Sonner's own light colors, a neutral near-black on white rather than Midnight. To keep light mode exactly as it was, those values became the light message tokens. Dark mode uses black and Sea Mist from the brand.
19. **A ring inside a solid fill takes the fill's text color.** The "+" buttons on the board's column headings and the × on the stage chip sit 4 to 6px inside their fill, so their ring is drawn on the fill, not the page. Cerulean is 1.3 to 2.5:1 on the stage fills in both modes, and 2.7:1 on Won's Sea Mist in dark mode, below the 3:1 a focus ring needs. The text on each fill already meets 4.5:1 against it, so the ring uses that color (`.solid-fill` in `global.css`). This changes those rings in light mode too, which the person agreed to during review.
