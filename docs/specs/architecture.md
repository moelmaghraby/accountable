# Spec: Architecture

Part of the [Accountable spec](../spec.md), which summarizes the product and lists where every ID and design decision lives.

The technology is set out in `docs/TECH_STACK.md`.

```
Browser (React app, port 5173)
   │  /api/*  (Vite proxies to the backend in development)
   ▼
FastAPI backend (127.0.0.1:8000)  ──  SQLAlchemy Core  ──  SQLite file data/accountable.db
```

## Repo layout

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

## Backend

- **FastAPI** with **Pydantic** models for every request and response. All routes are under `/api`. The backend listens on `127.0.0.1` only, so nothing outside the computer can reach it.
- **SQLAlchemy Core** table definitions and queries, no raw SQL and no ORM models. The one exception is the `PRAGMA` connection settings below. Foreign keys are on (`PRAGMA foreign_keys=ON`), with `ON DELETE SET NULL` for organization and main contact links and `ON DELETE CASCADE` for activities. WAL mode and a busy timeout let a reset run while the app reads. `CHECK` constraints cover stage, status, kind, the probability range, `value_cents >= 0` and exactly one of `contact_id` and `deal_id`. Indexes on every foreign key, `deals(stage, board_position)`, `deals(closed_at)`, `activities(occurred_at)` and `activities(follow_up_date, follow_up_done)`.
- **Alembic** creates and updates the tables, so later changes have a path that keeps the user's data. The app runs the migrations on startup.
- Each request runs in one transaction. A move, a stage change and its timeline entries are saved together or not at all.
- The database path comes from `ACCOUNTABLE_DB_PATH`, defaulting to `data/accountable.db`. Tests set their own.
- `clock.today()` and `clock.now()` use the computer's local time. Tests replace them to fix the date. Date-times are stored as local time without an offset, and the API adds the computer's offset when sending them.
- Dashboard figures are computed in SQL aggregates, not Python loops over every row.

## API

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

Styling is CSS Modules with design tokens as CSS custom properties in `src/styles/tokens.css`, so every color, size and radius in [Visual design](visual-design.md) has one source. Components use tokens only, never color values of their own. `tokens.css` sets each color token twice: the light value on `:root`, and the dark value on `:root[data-mode="dark"]`, together with `color-scheme: light` or `dark`. A small inline script in `index.html` reads the saved mode and sets `data-mode` on the `<html>` element before the app's code and styles load (MODE-2); the mode button then changes the same attribute and the saved value. Charts read their colors from the tokens at runtime and redraw when the mode changes. Save and error messages (Sonner) take their colors from tokens too. No library is added for dark mode.

After any save, the affected queries refresh (the record, its table, its timeline, the pipeline and the dashboard). Board moves update the cache first, so the card, its probability, close date, late badge and the totals move at once, then roll back if the save fails.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | `scripts/dev.mjs`, using only Node's built-in modules so it runs before anything is installed: checks Node and uv, runs `npm install` if packages are missing or out of date, `uv sync --frozen`, then starts uvicorn and Vite together with labelled output. Ports come from `ACCOUNTABLE_API_PORT` (8000) and `ACCOUNTABLE_WEB_PORT` (5173) |
| `npm test` | The TypeScript type checks, Vitest, pytest, then Playwright, stopping at the first failure. `npm run test:unit` skips Playwright; `npm run test:e2e` runs only Playwright |
| `npm run seed` | Resets the database to the sample data (SEED-4, SEED-5) |

## Testing

- **Backend (pytest):** every business rule (RULE-1 to RULE-15), each with the date fixed through `clock`; validation messages; delete results and counts; the dashboard figures against a small known data set; the 90-day board window; the sample data's counts and spread.
- **Frontend (Vitest with Testing Library):** money and date formatting, late and follow-up logic shown in the UI, form validation, table search and sort, the totals recalculated after a move, empty states, and reading and saving the mode (including a missing, unknown or unstorable value). The validation messages are checked word for word on both sides.
- **End to end (Playwright Test, installed Google Chrome):** starts its own backend and frontend on test ports (8100 and 5273) with a fresh test database in `e2e/.tmp/`, and fails on any console error or warning. Covers every section and action above, including keyboard use, axe accessibility checks on every page and every empty state in both modes, the contrast of focus rings (which axe can't see) in both modes, and the speed checks on the large data set. For dark mode it also proves that the mode button switches the mode and the choice survives a reload (MODE-1, MODE-2), and that the computed light-mode colors of the page, panels, ink, buttons, badges and chart marks are the same values as before dark mode was added (MODE-4).
- **By hand:** passing tests is necessary but not enough. Before a change is called done, someone uses it end to end in a real browser, the way a salesperson would, checking each screen by eye with no errors in the browser's console. The checks that can't run in `npm test` (RUN-1 to RUN-4) are recorded in `docs/STATUS.md`.

## Design decisions

**7. "Today" is the computer's local date.** Late deals, follow-ups, the 90-day window on Won and Lost, and the 12-month charts all use the local date of the computer running Accountable. The backend reads the date through one function, so tests can set it. Clocks changing for summer time aren't handled specially.
