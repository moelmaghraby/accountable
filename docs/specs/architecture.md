# Spec: Architecture

Part of the [Accountable spec](../spec.md), which summarizes the product and lists where every ID and design decision lives.

The technology is set out in `docs/TECH_STACK.md`.

```
Browser (React app)  ──  email and password, publishable key  ──►  Supabase Auth
   │  /api/* with the access token
   ▼
FastAPI backend  ──  SQLAlchemy Core  ──  Postgres on Supabase (DATABASE_URL)
                                          or SQLite in the tests and npm run dev:local
```

In development (`npm run dev`), the React app is served by Vite on port 5173, which passes `/api/*` to the backend on `127.0.0.1:8000`. Built (`npm start`) and on Render, FastAPI serves the built React app and the API from one port, so the browser talks to one address.

## Repo layout

```
package.json            npm scripts and the frontend workspace
pyproject.toml, uv.lock Python project for the backend
render.yaml             the Render web service (DEPLOY-1)
.env.example            the three settings, with no values
scripts/                Node scripts behind npm run dev, seed and test, and the stand-in for Supabase Auth
backend/accountable/    FastAPI app
  main.py               app, routers, startup (migrate and seed the database), serving the built frontend
  settings.py           reads and checks the settings from the environment
  db.py                 engine, tables (SQLAlchemy Core metadata), connection per request
  auth.py               checking the token, the signed-in person, keeping the people table up to date
  clock.py              today() and now(), the one place the date comes from
  rules.py              business rules: probabilities, moves, late, follow-up windows
  routers/              organizations, contacts, deals, activities, dashboard, search, me
  schemas.py            Pydantic request and response models, validation messages
  seed.py               sample data and the large data set
  migrations/           Alembic, configured in code
backend/tests/          pytest
frontend/               React, Vite, TypeScript
  index.html            applies the saved theme before the app loads (MODE-2)
  src/api/              typed API client and TanStack Query hooks
  src/auth/             the sign-in screen and the session
  src/lib/              formatting, rules and validation shared by the pages
  src/pages/            one folder per section
  src/components/       shared parts: tables, forms, dialogs, badges, timeline, charts
  src/styles/           design tokens for both modes and global styles
e2e/                    Playwright tests
data/                   the local database file for npm run dev:local (git-ignored)
```

The code is grouped by layer. If new areas such as quotes and invoices make the shared files large, it gets regrouped by area.

## Backend

- **FastAPI** with **Pydantic** models for every request and response. All routes are under `/api`. In development the backend listens on `127.0.0.1` only. Built and on Render it listens on every address, on `PORT`, and also serves the built frontend: any address outside `/api` gets the app's `index.html`, so the frontend's own routes work on refresh.
- **Settings** come from the environment, or from `.env` in development: `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. The browser gets the last two only. `DATABASE_URL` is Supabase's pooler connection string, because Render's free plan can't reach Supabase's direct database address. The tests and `npm run dev:local` set their own settings, which win over `.env`.
- **The database** is Postgres on Supabase for `npm run dev`, `npm start` and Render, and a SQLite file for the tests and `npm run dev:local`, with the same code for both. Postgres needs a driver, a new backend package.
- **SQLAlchemy Core** table definitions and queries, no raw SQL and no ORM models. There are two exceptions: the SQLite `PRAGMA` connection settings below, and the `ALTER TABLE … ENABLE ROW LEVEL SECURITY` statements in the migrations, which SQLAlchemy can't express and which run on Postgres only. Foreign keys are enforced, with `ON DELETE SET NULL` for organization and main contact links and `ON DELETE CASCADE` for activities; SQLite needs `PRAGMA foreign_keys=ON` for that. On SQLite, WAL mode and a busy timeout let a reset run while the app reads. `value_cents` is a big integer, so large deals times their probability can't overflow on Postgres, and money sums are cast back to whole numbers. `CHECK` constraints cover stage, status, kind, the probability range, `value_cents >= 0` and exactly one of `contact_id` and `deal_id`. Indexes on every foreign key, `deals(stage, board_position)`, `deals(closed_at)`, `activities(occurred_at)` and `activities(follow_up_date, follow_up_done)`.
- **Who added it:** the `people` table ([Sign-in and people](people.md#record)), and `created_by` and `updated_by` on the four records, each a link to `people` that's empty for the sample data (RULE-17). Rows in a local file from before this change get empty ones too.
- **Supabase's Data API can't reach the tables** (decision 25). Every table has row level security turned on with no policies, so the publishable key, which is public, can't read or change anything through Supabase's own API. The backend connects through `DATABASE_URL` as the database's owner, which row level security doesn't limit. A migration turns it on, so a new table gets it in the migration that makes it.
- **Alembic** creates and updates the tables on both databases, so later changes have a path that keeps the team's data. The app runs the migrations on startup.
- Each request runs in one transaction. A move, a stage change and its timeline entries are saved together or not at all.
- **Signing in:** every route except `GET /api/health` depends on one check in `auth.py` (RULE-16). It reads the `Authorization: Bearer` token, checks its signature against the signing keys Supabase publishes for the project (fetched once and kept), its expiry and that it was issued for signed-in users, then takes the person's id, email and display name from it. It adds or updates the person's row in `people` only when their email or name has changed. The routes get the person from this check, never from the request. Nothing in the backend calls Supabase Auth for each request. If the signing keys can't be fetched, the request gets `503` with "Couldn't reach the sign-in service", never `401`, so nobody is signed out because the network is down; the frontend treats it as an ordinary failed request and the page shows its load error (APP-3).
- **The stand-in sign-in** (RUN-5, decision 22) is turned on by a setting that only the tests and `npm run dev:local` set. It's a small local server that answers the few Supabase Auth requests the frontend makes, for two made-up people, and signs their tokens with a key made when it starts; the backend then checks tokens against that key instead of Supabase's. The backend refuses to start if the stand-in is turned on with a database that isn't SQLite, so it can never sit in front of the team's data.
- **Search** (SEARCH-3) uses SQLAlchemy's case-ignoring `LIKE`, with `%`, `_` and the escape character escaped in the typed text, and runs three small queries, one for each kind of record, each limited to five rows.
- `clock.today()` and `clock.now()` use the local time of the machine the backend runs on: this computer in development, and the time zone in `TZ` on Render (decision 7). Tests replace them to fix the date. Date-times are stored as local time without an offset, and the API adds the backend's offset when sending them.
- Dashboard figures are computed in SQL aggregates, not Python loops over every row.

## API

All bodies are JSON. Every route except `GET /api/health` needs `Authorization: Bearer <access token>`, and returns `401` without a valid one (RULE-16). Money is sent as `value_cents`. Dates are `YYYY-MM-DD`; date-times are ISO 8601 with the local offset. Validation errors return `422` with `{"errors": {"field": "message"}}`, using the messages in FORM-2. A missing record returns `404`. Every organization, contact, deal and activity in a response carries `created_by` and `updated_by`, each `{id, name}` or `null` (RULE-17); the dashboard's recent activity does too.

| Method and path | What it does |
|---|---|
| `GET /api/health` | `{"ok": true}`, for the scripts, the tests and Render to wait on. Needs no sign-in |
| `GET /api/me` | The signed-in person: `{id, name, email, initials}`, with the name and initials worked out as in [Sign-in and people](people.md#record) |
| `GET /api/search?q=` | Up to five matches each: `organizations` (`id`, `name`, `industry`), `contacts` (`id`, `name`, `organization_name`, `job_title`) and `deals` (`id`, `name`, `stage`, `value_cents`), in the order in SEARCH-2. An empty `q` returns three empty lists |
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

## Frontend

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

Signing in uses Supabase Auth from the browser, with `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`; neither the database settings nor any secret key reach the browser. The browser keeps the session and renews it (AUTH-3), and the API client sends its access token with every request. A `401` from the API shows the sign-in screen (AUTH-5). Signing out clears TanStack Query's cache, so no data is left in the browser (AUTH-4). Until the session is known, the app shows nothing rather than the sign-in screen or a page.

The top bar's search is a combobox built from the same pickers the forms use (cmdk on a Radix popover), with its filtering turned off, since the backend does the matching. The menu is a Radix dropdown menu, with the theme as a radio group.

Styling is CSS Modules with design tokens as CSS custom properties in `src/styles/tokens.css`, so every color, size and radius in [Visual design](visual-design.md) has one source. Components use tokens only, never color values of their own. `tokens.css` sets each color token twice: the light value on `:root`, and the dark value on `:root[data-mode="dark"]`, together with `color-scheme: light` or `dark`. A small inline script in `index.html` reads the saved theme, works out System from the device's setting (`prefers-color-scheme`), and sets `data-mode` to `light` or `dark` on the `<html>` element before the app's code and styles load (MODE-2). The menu then changes the same attribute and the saved value, and on System the app listens for the device's setting to change (MODE-5). Charts read their colors from the tokens at runtime and redraw when the mode changes. Save and error messages (Sonner) take their colors from tokens too. No library is added for themes.

After any save, the affected queries refresh (the record, its table, its timeline, the pipeline and the dashboard). Board moves update the cache first, so the card, its probability, close date, late badge and the totals move at once, then roll back if the save fails.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | `scripts/dev.mjs`, using only Node's built-in modules so it runs before anything is installed: checks Node, uv and the settings in `.env`, runs `npm install` if packages are missing or out of date, `uv sync --frozen`, then starts uvicorn and Vite together with labelled output. Ports come from `ACCOUNTABLE_API_PORT` (8000) and `ACCOUNTABLE_WEB_PORT` (5173) |
| `npm run dev:local` | The same, on `data/accountable.db` with the stand-in sign-in (RUN-5) |
| `npm run build` | Builds the frontend into `frontend/dist` |
| `npm start` | Runs the backend alone, serving `frontend/dist` and the API on `PORT` (RUN-6). Render runs this |
| `npm test` | The TypeScript type checks, Vitest, pytest, then Playwright, stopping at the first failure. `npm run test:unit` skips Playwright; `npm run test:e2e` runs only Playwright |
| `npm run seed` | Resets the shared database to the sample data, or the local one with `--local` (SEED-4, SEED-5) |

## Testing

Every unit test, in pytest and Vitest, runs in under a second on this computer, because CI runs them on a much slower machine. No test calls Supabase or needs `.env`; the tests set every setting they use.

- **Backend (pytest):** every business rule (RULE-1 to RULE-17), each with the date fixed through `clock`; validation messages; delete results and counts; the dashboard figures against a small known data set; the 90-day board window; the sample data's counts and spread. Every route but health refuses a request with no token, an expired one, one signed with the wrong key and one for another project, checked by walking the app's routes so a new route can't miss the check; the person comes from the token even when the body names someone else. Search: part of a name in any case, names only, `%` and `_`, the five-row limit and the order. The tests sign their own tokens with a key they make.
- **Frontend (Vitest with Testing Library):** money and date formatting, late and follow-up logic shown in the UI, form validation, table search and sort, the totals recalculated after a move, empty states, reading and saving the theme (including System, a missing, unknown or unstorable value, and the device's setting changing), the initials, the sign-in screen's messages, and the search list's keyboard use. The validation messages are checked word for word on both sides.
- **End to end (Playwright Test, installed Google Chrome):** starts its own backend and frontend on test ports (8100 and 5273) with a fresh test database in `e2e/.tmp/` and the stand-in sign-in, and fails on any console error or warning or on any request that leaves the computer. The tests sign in once as a stand-in person and reuse that session. They also prove that signed out, every page shows the sign-in screen and every API route refuses; the sign-in screen's messages; signing out in one tab signs out the others; who added a record shows on its page and its timeline; the top bar's search by keyboard and mouse; and the theme menu, with the choice remembered and System following the device's setting as the test changes it. Covers every section and action above, including keyboard use, axe accessibility checks on every page and every empty state in both modes, the contrast of focus rings (which axe can't see) in both modes, and the speed checks on the large data set. For dark mode it also proves that the menu switches the theme and the choice survives a reload (MODE-1, MODE-2), and that the computed light-mode colors of the page, panels, ink, buttons, badges and chart marks are the same values as before dark mode was added (MODE-4).
- **By hand:** passing tests is necessary but not enough. Before a change is called done, someone uses it end to end in a real browser, the way a salesperson would, checking each screen by eye with no errors in the browser's console. The checks that can't run in `npm test` (RUN-1 to RUN-6 and DEPLOY-1 to DEPLOY-3) are recorded in `docs/STATUS.md`. Since the tests never touch Supabase, these by-hand checks are the only ones on Postgres: the migrations on a new Supabase database, signing in, search, and two people seeing each other's changes and names, both with `npm start` on this computer and on Render.

## Design decisions

**7. "Today" is the date where the backend runs.** Late deals, follow-ups, the 90-day window on Won and Lost, and the 12-month charts all use the local date of the machine running the backend, so everyone on the team sees the same "today". On this computer that's its own time zone. Render's machines run on UTC, so `render.yaml` sets `TZ` to the team's time zone, entered in Render; without it, the day would change at midnight UTC. The backend reads the date through one function, so tests can set it. Clocks changing for summer time aren't handled specially.

**22. Tests sign in through a stand-in that only works with SQLite.** The end-to-end tests and `ui-check` have to sign in without anyone's real password and without touching Supabase, and CI has no secrets. A stand-in that answers the frontend's few Supabase Auth requests and signs tokens with its own key means the sign-in screen, the session, the token check and signing out all run as they do for real. Any other way in, such as a header that skips the check, would be one more route into the real app. The stand-in is limited to SQLite, which the team's data never uses, so a mistaken setting can't open the shared database.

**25. Supabase's Data API can't reach the tables.** Supabase offers every table in the database through its own API, to anyone holding the publishable key, which is in every browser that opens Accountable. Without row level security, anyone could read and change the team's data that way, around the backend's sign-in check. Row level security with no policies closes that path and leaves the backend, which connects as the database's owner, as the only way in. Turning off the Data API in the dashboard would do the same, but a setting outside the repo is easy to miss on a new project.
