# Plan: sign-in, search and a user menu

How the change in [`intent.md`](intent.md) gets built. The spec already describes the result: [`people.md`](../../specs/people.md) (RULE-16, RULE-17, AUTH-1 to AUTH-6, WHO-1 to WHO-3), [`app.md`](../../specs/app.md) (APP-1, APP-2, APP-5, SEARCH-1 to SEARCH-4, MENU-1, MENU-2, MODE-1 to MODE-5, PERF-1), [`setup.md`](../../specs/setup.md) (SEED-1, SEED-4, RUN-1 to RUN-6, DEPLOY-1 to DEPLOY-3), [`architecture.md`](../../specs/architecture.md) and [`visual-design.md`](../../specs/visual-design.md). This plan says which files change, who builds what, in what order, what could go wrong, and how we prove it works.

## Files that change

The files are grouped into eight parts. **Each file belongs to exactly one part**, so each part can be built by a different agent without two of them editing the same file. A part can work in more than one phase. When one part needs something from another, such as a model, a hook or a slot in the top bar, the part that owns the file adds it, as listed in [Order of work](#order-of-work).

### Part A: Backend platform (settings, database, sign-in check, people)

| File | Change |
|---|---|
| `pyproject.toml`, `uv.lock` | Add `psycopg[binary]` and `pyjwt[crypto]` (see [New dependencies](#new-dependencies)) |
| `backend/accountable/settings.py` (new) | Reads `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `ACCOUNTABLE_AUTH_STAND_IN` from the environment. The backend never reads `.env` itself; the Node scripts load it. Refuses to start if the stand-in is on and `DATABASE_URL` isn't SQLite, or if the stand-in is off and `SUPABASE_URL` isn't `https` (decision 22) |
| `backend/accountable/db.py` | One engine from `DATABASE_URL` in place of `ACCOUNTABLE_DB_PATH`. SQLite keeps its PRAGMAs. Postgres uses the `postgresql+psycopg` driver, `pool_pre_ping` and no prepared statements, for Supabase's pooler. Adds the `people` table, and `created_by` and `updated_by` (links to `people.id`, nullable) on the four record tables. `prepare()` moves here from `main.py`: "new" now means "no tables yet", not "no file" (SEED-1) |
| `backend/accountable/migrations/env.py` | Also runs offline, rendering the migrations as SQL for a given dialect without a database, so the tests can read the Postgres statements (Risks 4 and 14) |
| `backend/accountable/migrations/versions/0002_people_and_who.py` (new) | Creates `people` and adds `created_by` and `updated_by` with their indexes. Widens `deals.value_cents` to a big integer. On Postgres only, turns on row level security for every table, `alembic_version` included (decision 25) |
| `backend/accountable/auth.py` (new) | The one sign-in check (RULE-16): reads `Authorization: Bearer`, checks the signature against the project's published keys (fetched once and kept, fetched again for an unknown `kid`), the algorithm (ES256 or RS256 only), `exp`, `aud` = `authenticated` and `iss` = `{SUPABASE_URL}/auth/v1`. It returns the person's id, email and display name (from `user_metadata.display_name`), and adds or updates their `people` row only when their email or name changed, with an insert that is safe when two first requests arrive at once. It also works out the shown name and initials (people.md). Exposes `CurrentPerson` for routes. If the keys can't be fetched, it answers `503` with `{"detail": "Couldn't reach the sign-in service"}`, never `401`, so nobody is signed out because the network is down (Risk 8) |
| `backend/accountable/main.py` | The lifespan calls `settings.check()` and `db.prepare()`. Every router is included with the sign-in check as a dependency, so a new route can't miss it; `GET /api/health` stays open. Includes `me` (phase 1) and `search` (phase 2). Serves `frontend/dist` when it exists: files under `/assets`, and `index.html` for any path outside `/api` (RUN-6). An unknown `/api/...` path gets a JSON `404`, never the page |
| `backend/accountable/routers/me.py` (new) | `GET /api/me`: `{id, name, email, initials}` |
| `backend/accountable/seed.py` | Reads `DATABASE_URL`, takes `--local` (the SQLite file `data/accountable.db`), and its question names the database's host, never its password (SEED-4). Keeps `people`. Leaves `created_by` and `updated_by` empty (WHO-2). The sample data sets its own ids, so `id_sequence_resets(dialect)` builds one statement per record table that moves its Postgres id sequence past the highest id (`setval(pg_get_serial_sequence(…), coalesce(max(id), 0) + 1, false)`, through SQLAlchemy's `func`), and none on SQLite. `load()` runs them after every insert of sample data, so both the first start (SEED-1) and `npm run seed` (SEED-4) leave the sequences right (Risk 1) |
| `backend/tests/conftest.py` | Each test's database is a SQLite `DATABASE_URL`. A signing key made once per session, with its public key handed straight to `auth.py`, so no test fetches anything. The `client` fixture signs in as a test person by default, and `as_person(...)` switches person |
| `backend/tests/test_auth.py` (new) | RULE-16 (see [Proof](#proof)) |
| `backend/tests/test_people.py` (new) | The people table, the shown name and initials, `GET /api/me` |
| `backend/tests/test_settings.py` (new) | The settings, the stand-in guard, the Postgres URL and engine options |
| `backend/tests/test_serving.py` (new) | Serving the built frontend |
| `backend/tests/test_postgres.py` (new) | What only runs on Postgres, checked without one: the migrations rendered as Postgres SQL, and the sequence statements compiled for Postgres (Risks 1, 4 and 14) |
| `backend/tests/test_startup.py` | `DATABASE_URL` in place of `ACCOUNTABLE_DB_PATH`; "new" means no tables |
| `backend/tests/test_seed.py` | `--local`, the new question, people kept, no one recorded on the sample data |

### Part B: Backend records (who added it, and queries that work on both databases)

| File | Change |
|---|---|
| `backend/accountable/schemas.py` | `PersonRef` (`{id, name}`); `created_by` and `updated_by` on Organization, Contact, Deal and Activity, and on the dashboard's recent activity. `Me` (phase 1) and the search results models (phase 2), for parts A and F to use |
| `backend/accountable/routers/__init__.py` | A helper that joins `people` twice (as added and changed) and turns the two rows into `PersonRef`s |
| `backend/accountable/routers/organizations.py`, `contacts.py`, `deals.py`, `activities.py` | Each write takes `CurrentPerson` and sets `created_by` and `updated_by` (RULE-17). Each read returns them |
| `backend/accountable/rules.py` | `change_stage`, `change_status`, `make_customer_if_won`, `move_deal`, `insert_at_top` and the system entries take the person, so what a change writes is recorded against them. `_write_positions` stays as it is: other cards closing up isn't a change to them (RULE-14, RULE-17) |
| `backend/accountable/routers/dashboard.py` | Recent activity carries `created_by`. The monthly grouping uses `extract(year)` and `extract(month)` in place of SQLite's `strftime`. Money sums are cast to big integers, so Postgres never overflows `value_cents * probability` or returns decimals |
| `backend/tests/test_who.py` (new) | RULE-17 and WHO-2 |
| `backend/tests/test_dashboard.py`, `test_timelines.py`, `test_move.py` | Recent activity, timeline entries and board moves carry who added or changed them |

### Part C: Scripts, test harness and deploy

| File | Change |
|---|---|
| `scripts/env.mjs` (new) | Loads `.env` with Node's own `util.parseEnv`, with the process's environment winning. Names any missing setting in plain words and mentions `npm run dev:local` (RUN-1) |
| `scripts/auth-stand-in.mjs` (new) | The stand-in for Supabase Auth (RUN-5, decision 22), using Node's built-in `http` and `crypto` only. Makes an ES256 key when it starts, and answers what the browser's auth client calls: `POST /auth/v1/token` (password and refresh token), `GET /auth/v1/user`, `POST /auth/v1/logout` and `GET /auth/v1/.well-known/jwks.json`, with CORS. Sam Lee (`sam@example.com`) and Maria Lopez (`maria@example.com`), password `local-only`, with fixed ids. A wrong password gets the same `400 invalid_credentials` as Supabase. Any other method or path gets a `404` and a line in its output naming it ("The stand-in doesn't answer GET /auth/v1/…"), so a call the stand-in doesn't know fails the end-to-end test through the console check, rather than working by accident (Risk 12) |
| `scripts/dev.mjs` | Loads `.env` and checks the three settings. `--local` starts the stand-in, points `SUPABASE_URL` at it, turns on `ACCOUNTABLE_AUTH_STAND_IN` and uses `sqlite:///data/accountable.db`, with no `.env` needed (RUN-5) |
| `scripts/start.mjs` (new) | `npm start`: loads `.env` if there is one and runs `uv run --frozen --no-sync uvicorn accountable.main:app` on `0.0.0.0:$PORT` (8000 by default), serving `frontend/dist` (RUN-6). `--no-sync`, so starting never installs anything: on Render the build has done it, and locally `npm run dev` or `npm test` has |
| `scripts/seed.mjs` | Loads `.env`; passes `--local`, `--large` and `--yes` through |
| `package.json` | `dev:local`, `build` and `start` scripts; the description now says it's shared by a team |
| `.env.example` (new) | `DATABASE_URL=`, `SUPABASE_URL=`, `SUPABASE_PUBLISHABLE_KEY=`, with no values |
| `render.yaml` (new) | One web service, `runtime: python`, `plan: free`, `healthCheckPath: /api/health`. Build command: `npm ci --no-audit --no-fund && npm run build && uv sync --frozen --no-dev`. Start command: `npm start`. Plain values: `NODE_VERSION: "24"` and `NPM_CONFIG_ENGINE_STRICT: "true"`, so `npm ci` stops the build with a clear message if Render's Node is older than `package.json`'s `>=24`. Entered in Render, with `sync: false` and no value in the file: `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `TZ` (DEPLOY-1, DEPLOY-2). Python comes from `.python-version` (3.12), and uv is there because `uv.lock` is (Risk 15) |
| `playwright.config.ts` | A third web server, the stand-in on port 8200. The backend and Vite get `SUPABASE_URL` pointed at it and the stand-in turned on. A `setup` project signs in once; `main` and `perf` depend on it and reuse its saved session |
| `e2e/start-api.mjs` | `DATABASE_URL=sqlite:///e2e/.tmp/accountable.db` and the stand-in settings |
| `e2e/auth.setup.ts` (new) | Signs in as Sam Lee through the sign-in screen and saves the session to `e2e/.tmp/` |
| `e2e/fixtures.ts` | Also fails a test on any request to a host other than `localhost` or `127.0.0.1` |
| `e2e/helpers.ts` | `api()` gets a token from the stand-in and sends it. `reseed()` sets `DATABASE_URL`. `startInMode()` also takes `system`. A `signIn(page, person)` helper for the tests that need a second person or a signed-out page |
| `e2e/accessibility.spec.ts`, `e2e/keyboard.spec.ts` | Axe and the focus-ring checks also cover the new screen states, in both themes: the sign-in screen with an error, the session-ended note and the stand-in note (phase 1); the open search list with matches, with none and failed (phase 2); the open menu (phase 3) |
| `.claude/agents/ui-check.md` | Runs against `npm run dev:local` and signs in as `sam@example.com` with `local-only`. Also checks the sign-in screen, the search list and the menu |

### Part D: Frontend sign-in and the app shell

| File | Change |
|---|---|
| `frontend/package.json`, `package-lock.json` | Add `@supabase/auth-js` (see [New dependencies](#new-dependencies)) |
| `frontend/vite.config.ts` | Reads `.env` from the repo root and `define`s exactly `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `ACCOUNTABLE_AUTH_STAND_IN` for the browser, by name, never by prefix, so no other setting can reach it |
| `frontend/src/auth/authClient.ts` (new) | The one auth client, with the session kept and renewed in this browser (AUTH-3) |
| `frontend/src/auth/session.tsx` (new) | `SessionProvider` and `useSession`: unknown, signed out (with an optional "session ended" reason) or signed in. Follows the client's events, so a sign-out in one tab signs out the others (AUTH-4). Signing out clears TanStack Query's cache. Exports `signOut()` for the menu |
| `frontend/src/auth/SignInScreen.tsx`, `SignInScreen.module.css` (new) | The sign-in screen as in AUTH-2 and visual-design.md's layout: fields, messages, "Signing in…", the session-ended note (AUTH-5) and the stand-in's note (RUN-5) |
| `frontend/src/auth/signInMessages.ts` (new) | Turns the client's errors into AUTH-2's messages: wrong email or password, too many attempts, can't reach the service |
| `frontend/src/api/client.ts` | Sends the access token with every request. A `401` tells the session the sign-in has ended (AUTH-5). A `503` is an ordinary failed request, so the page shows its load error and stays signed in (Risk 8) |
| `frontend/src/App.tsx` | Shows nothing until the session is known, the sign-in screen when signed out (at any address, AUTH-1, decision 21), and the routes when signed in |
| `frontend/src/components/Layout.tsx`, `Layout.module.css` | The right of the top bar: the search box (phase 2), then the menu button in place of the mode button (phase 3), 12px apart, fitting on one line down to 1024px (APP-1) |
| `frontend/src/auth/*.test.ts(x)` (new), `frontend/src/api/client.test.ts`, `frontend/src/App.test.tsx`, `frontend/src/components/Layout.test.tsx` | Unit tests (see [Proof](#proof)) |
| `e2e/sign-in.spec.ts` (new) | AUTH-1 to AUTH-5 and RULE-16 end to end |

### Part E: Frontend "who added it"

| File | Change |
|---|---|
| `frontend/src/api/types.ts` | `PersonRef`; `created_by` and `updated_by` on Organization, Contact, Deal and Activity |
| `frontend/src/test/factories.ts` | The new fields, empty by default |
| `frontend/src/components/WhoAdded.tsx`, `WhoAdded.module.css`, `WhoAdded.test.tsx` (new) | "Added by Maria Lopez on 3 Dec 2026" and "Last changed by Sam Lee on 5 Dec 2026", under a `--line` divider; "Added on 3 Dec 2026" with no name for the sample data (WHO-1, WHO-2) |
| `frontend/src/pages/organizations/OrganizationPage.tsx`, `contacts/ContactPage.tsx`, `deals/DealPage.tsx`, and their tests | `WhoAdded` at the end of the details (ORG-2, CON-3, DEAL-3) |
| `frontend/src/components/Timeline.tsx`, `Timeline.module.css`, `Timeline.test.tsx` | " · Maria Lopez" after the linked record, or the name alone (ACT-2) |
| `frontend/src/pages/dashboard/RecentActivity.tsx`, `RecentActivity.test.tsx` | The same for recent activity (DASH-5) |
| `e2e/who.spec.ts` (new) | WHO-1 to WHO-3 end to end |

### Part F: Search (phase 2)

| File | Change |
|---|---|
| `backend/accountable/routers/search.py` (new) | `GET /api/search?q=`: trims `q`, escapes `%`, `_` and the escape character, and runs three case-ignoring `LIKE` queries on names, five rows each, names starting with the text first, then A to Z ignoring case (SEARCH-2, SEARCH-3) |
| `backend/tests/test_search.py` (new) | Search (see [Proof](#proof)) |
| `frontend/src/api/search.ts`, `search.test.ts` (new) | `SearchResults` type and `useSearch(text)`: waits for a 150 ms pause, and keys each query by its text, so an older answer never replaces a newer one |
| `frontend/src/components/SearchBox.tsx`, `SearchBox.module.css`, `SearchBox.test.tsx` (new) | The combobox: cmdk on a Radix popover, with its own filtering off, the three groups, the bold typed part, the states and the keyboard (SEARCH-1 to SEARCH-4) |
| `e2e/search.spec.ts` (new) | Search end to end |
| `e2e/perf.spec.ts` | The top bar's matches within 300 ms on the large data set (PERF-1) |

### Part G: The menu and themes (phase 3)

| File | Change |
|---|---|
| `frontend/index.html` | The script before the app loads: `light` and `dark` as saved, anything else is System, worked out from `prefers-color-scheme` (MODE-2) |
| `frontend/src/lib/mode.ts`, `mode.test.ts` | The choice is `light`, `dark` or `system`; the applied mode is `light` or `dark`. On System it follows the device's setting as it changes (MODE-5) |
| `frontend/src/api/me.ts`, `me.test.ts` (new) | `Me` type and `useMe()` |
| `frontend/src/components/AccountMenu.tsx`, `AccountMenu.module.css`, `AccountMenu.test.tsx` (new) | The Sea Green initials button and the Radix dropdown menu: name and email, Theme as a radio group, Sign out (MENU-1, MENU-2, MODE-1) |
| `frontend/src/components/ModeButton.tsx`, `ModeButton.test.tsx` | Deleted |
| `e2e/mode.spec.ts` | Rewritten for the menu: choosing each theme, remembering it, System as the default, the device's setting changing, no flash, blocked storage, a saved `light` or `dark` kept |
| `e2e/menu.spec.ts` (new) | MENU-1 and MENU-2 end to end |

### Part H: Docs (the lead, not a builder)

| File | Change |
|---|---|
| `docs/STATUS.md` | What's done after each phase, the by-hand checks, and where the build differs from this plan |
| `docs/specs/architecture.md`, `setup.md`, `docs/spec.md` | Only where the build settles something the spec left open: `settings.py` in the repo layout, the row level security statements as the second exception to "no raw SQL" (Risk 4), `value_cents` as a big integer, the `503` when the sign-in service can't be reached (Risk 8), the difference in search for non-ASCII letters (Risk 9), and the stand-in's port |

### New dependencies

The intent allows a new dependency only where the plan makes the case. There are three:

- **`psycopg[binary]`** (backend). SQLAlchemy needs a driver to talk to Postgres; the spec already says so. psycopg 3 is the driver SQLAlchemy recommends, and the binary build needs nothing installed on Render.
- **`pyjwt[crypto]`** (backend). Checking a token means verifying an ES256 or RS256 signature and reading a key set, which is security code that shouldn't be written by hand. PyJWT is the standard library for it and brings `cryptography` for the curves. The tests use it to sign their own tokens too.
- **`@supabase/auth-js`** (frontend). It signs in, keeps the session, renews it and shares it between tabs (AUTH-3, AUTH-4), which is exactly what AUTH-3 to AUTH-5 need. It's the auth part of `@supabase/supabase-js` on its own: the browser has no reason to carry Supabase's data client, since the Data API is closed to it (decision 25).

Nothing new for the stand-in, `.env` or the menu: Node's `http`, `crypto` and `util.parseEnv`, and Radix's dropdown menu, which is already installed.

## Order of work

Three phases, as the intent asks: sign-in and the database first, then search, then the user menu. Each phase ends with `npm run check` passing and a stop for the person to look and commit. Within a phase, the steps in one row can run in parallel, by different agents, because their parts share no files.

### Phase 1: Sign-in and the database

| Step | Parts | Work | Needs |
|---|---|---|---|
| 1.1 | A | `settings.py`, `db.py` with `DATABASE_URL` and the new tables, migration `0002` and offline rendering in `env.py`, `db.prepare()`, the seed changes and their sequence statements, `test_postgres.py`, and `conftest.py` on `DATABASE_URL` with a signing key. Existing tests pass on SQLite | nothing |
| 1.1 | C | `env.mjs`, the stand-in, `dev.mjs` and `dev:local`, `start.mjs`, `seed.mjs`, `package.json`, `.env.example`, `render.yaml` | the setting names, which the spec fixes |
| 1.1 | D | The dependency, `vite.config.ts`, the auth client, the session, the sign-in screen and its messages, the token in `client.ts`, the gate in `App.tsx`, with unit tests that fake the auth client | nothing |
| 1.2 | A | `auth.py`, the check on every router in `main.py`, `me.py`, serving `frontend/dist`, and their tests. From here every route needs a token, so `conftest.py` signs in by default | B's `Me` model (B adds it first, a small change) |
| 1.2 | B | `PersonRef` and `Me` in `schemas.py`; who added and changed each record through the routers and `rules.py`; the portable month grouping and money sums in `dashboard.py`; `test_who.py` | A's `people` table and `CurrentPerson` |
| 1.2 | C | The end-to-end harness: the stand-in in `playwright.config.ts`, `start-api.mjs`, `auth.setup.ts`, the signed-in `api()` and `reseed()` in `helpers.ts`, no requests off the computer in `fixtures.ts`. Every existing end-to-end test passes signed in | A's check and D's sign-in screen |
| 1.3 | E | The new fields in `types.ts` and `factories.ts`, `WhoAdded`, the three record pages, the timeline and recent activity | B's response shape |
| 1.3 | D | `e2e/sign-in.spec.ts` | C's harness |
| 1.3 | C | The sign-in screen's states in `accessibility.spec.ts` and `keyboard.spec.ts`; `ui-check.md` | D's screen |
| 1.4 | E | `e2e/who.spec.ts` | C's `signIn()` helper for the second person |
| 1.5 | H | `npm run check` passes. STATUS.md. **Stop:** the person runs `npm run dev:local` and signs in as both made-up people; then, with a `.env` for a new Supabase project, `npm run dev` creates the tables and sample data there, and they sign in as two real people and see each other's names. Then they commit | all of the above |

### Phase 2: Search

| Step | Parts | Work | Needs |
|---|---|---|---|
| 2.1 | B | The search results models in `schemas.py` | nothing |
| 2.2 | F | `routers/search.py` and `test_search.py`; `api/search.ts`; `SearchBox` and its unit tests | B's models (backend only) |
| 2.2 | A | Include the search router in `main.py` | F's router |
| 2.3 | D | The search box in `Layout.tsx`, beside the mode button for now | F's `SearchBox` |
| 2.4 | F | `e2e/search.spec.ts`, and the 300 ms check in `perf.spec.ts` | D's top bar |
| 2.4 | C | The search list's states in `accessibility.spec.ts` and `keyboard.spec.ts`, in both modes | D's top bar |
| 2.5 | H | `npm run check` passes. STATUS.md. **Stop:** the person tries search on Supabase (by-hand, the only Postgres check) and commits | all of the above |

### Phase 3: The user menu

| Step | Parts | Work | Needs |
|---|---|---|---|
| 3.1 | G | System in `mode.ts` and `index.html`; `api/me.ts`; `AccountMenu` and its unit tests | D's `signOut()`, A's `/api/me` |
| 3.2 | D | `Layout.tsx` swaps the mode button for `AccountMenu`, the last change to the top bar | G's `AccountMenu` |
| 3.2 | G | Delete `ModeButton`; rewrite `e2e/mode.spec.ts`; `e2e/menu.spec.ts` | D's top bar |
| 3.3 | C | The open menu, and every page on System with the device dark and light, in `accessibility.spec.ts` and `keyboard.spec.ts`; ui-check covers the menu | G's menu |
| 3.4 | H | `npm run check` passes. The ui-check agent runs on `npm run dev:local`. STATUS.md. **Stop:** the by-hand checks below, then the person commits and the change moves to Test |

The by-hand checks at the end (architecture.md, Testing): `npm run build` then `npm start` against Supabase, signed in, at `http://localhost:8000` (RUN-6, success criterion 6); two people seeing each other's changes and names; a display name changed in Supabase's dashboard showing after the session renews, and a removed person losing access within the hour (AUTH-6); and, in the Deploy stage, the same on Render (DEPLOY-1 to DEPLOY-3). The results go in STATUS.md.

## Risks

1. **The sample data's own ids break adding records on Postgres.** `seed.py` sets every id itself, so Postgres's id sequences stay at 1 and the first record anyone adds fails on a duplicate id. SQLite doesn't have this problem, so no test would catch it. *Fix:* `seed.py`'s `id_sequence_resets()` moves each sequence past the highest id after every load of sample data, on Postgres only. *Proof:* `test_postgres.py` compiles the statements for Postgres and checks there's one per record table, each naming that table's sequence and starting after its highest id (or at 1 when it's empty), and none on SQLite. It also checks that `load()` asks for them on every load. The phase 1 by-hand check still adds one of each record on Supabase, since only a real Postgres proves the statements run.
2. **SQL that only works on SQLite.** The dashboard groups months with `strftime`, which Postgres doesn't have. `value_cents * probability` is a 32-bit multiplication on Postgres, so it fails above $214,748 at 100%, and Postgres returns big sums as decimals. *Mitigation:* `extract` for the months, `value_cents` widened to a big integer in `0002`, and sums cast back to integers (part B). A unit test compiles the dashboard's queries for the Postgres dialect, so a SQLite-only function fails in `npm test`. Everything else on Postgres is checked by hand, since the tests never touch Supabase.
3. **Supabase's pooler.** Render's free plan can only reach Supabase through its pooler. In transaction mode, the pooler breaks psycopg's prepared statements, and Supabase's connection string starts `postgresql://`, which SQLAlchemy would hand to a driver we don't install. Render's sleep also drops open connections. *Mitigation:* `db.py` switches the scheme to `postgresql+psycopg`, turns prepared statements off and checks connections before use (`pool_pre_ping`), with a unit test of the engine options.
4. **Row level security needs raw SQL.** Turning it on is `ALTER TABLE … ENABLE ROW LEVEL SECURITY`, which SQLAlchemy Core can't express, and the spec allows raw SQL only for the SQLite PRAGMAs. *Fix:* the migration runs those statements with `op.execute`, on Postgres only, as a second named exception. The person agreed to this on 23 December 2026; architecture.md names it in phase 1. *Proof:* `test_postgres.py` renders every migration as Postgres SQL, offline, and checks that each of the six tables (the four records, `people` and `alembic_version`) gets `ENABLE ROW LEVEL SECURITY`, and that no PRAGMA reaches Postgres. The by-hand check confirms that the publishable key can't read a table through Supabase's Data API.
5. **The stand-in in front of the team's data.** If `ACCOUNTABLE_AUTH_STAND_IN` were on against Supabase, anyone could sign in as a made-up person. *Mitigation:* `settings.py` refuses to start with the stand-in on and a non-SQLite `DATABASE_URL`, and refuses an `http` `SUPABASE_URL` without the stand-in. Both have unit tests. `render.yaml` doesn't name the setting.
6. **A setting leaking into the browser bundle.** Vite puts any setting it's given into the built JavaScript. A prefix like `SUPABASE_` would carry a secret key, if one were ever added to `.env`. *Mitigation:* `vite.config.ts` defines the three names one by one. gitleaks still scans the tree and the history. The built bundle is checked once by hand for `DATABASE_URL`'s host.
7. **Where Supabase puts the display name.** The Supabase project is brand new, so it signs tokens with asymmetric keys and publishes them, as `auth.py` expects; the legacy shared secret isn't a concern. What's left is that the display name set in Supabase's dashboard may sit in the token under another name than `user_metadata.display_name`. *Check, not a fix:* the phase 1 by-hand check decodes one real token. If the name is elsewhere, `auth.py` reads it from there, with a unit test.
8. **Supabase unreachable from the backend.** If the key set can't be fetched the first time, the backend can't check any token. *Fix:* keys are fetched on first use and kept. A failed fetch answers `503` with "Couldn't reach the sign-in service", not `401`, and the frontend treats a `503` as an ordinary failed request: pages show their load error (APP-3, RUN-2) and nobody is signed out because the network is down. *Proof:* `test_auth.py` (a failed fetch gives `503` and writes nothing) and `client.test.ts` (a `503` doesn't sign out). The spec doesn't cover this case, so architecture.md gets one sentence on it (part H).
9. **Search isn't quite the same on both databases.** SQLite only ignores case for ASCII letters, and Postgres also does it for letters like "Ö". Postgres sorts by its collation, which treats spaces and punctuation differently from SQLite. The tests only see SQLite. **Accepted by the person.** Tests use ASCII names, which behave the same on both, and STATUS.md records the difference. Nothing is built for it.
10. **Two first requests from a new person at once.** Both would try to add their `people` row, and the second would fail. *Mitigation:* the insert uses the dialect's own "on conflict" form, which both SQLite and Postgres support through SQLAlchemy Core.
11. **Every existing end-to-end test breaks at once.** They call the API without a token, open pages without signing in, and expect a mode button. *Mitigation:* part C's harness (step 1.2) lands before any new end-to-end spec, and the mode button stays until phase 3, so the existing tests are fixed once, not three times.
12. **The stand-in drifting from Supabase.** If `@supabase/auth-js` calls an endpoint the stand-in doesn't answer, sign-in works in tests and fails for real, or the other way round. *Fix:* the auth-js version is pinned in the lockfile, so it only changes when someone updates it on purpose. The stand-in answers only the five endpoints it knows. Anything else gets a `404` and a line naming the call, and the browser's "Failed to load resource" for it fails the end-to-end test through the console check. *Proof:* every end-to-end test, after an auth-js update as much as now. The phase 1 by-hand check signs in, renews and signs out against real Supabase, which is the only way to catch the other direction: the stand-in answering something Supabase answers differently.
13. **Unit tests over a second each.** Fetching keys, making a key per test or migrating per test would be slow. *Mitigation:* one key per session, handed straight to `auth.py`; the template database is still copied per test. `pytest --durations=10` and Vitest's slowest tests are read at the end of each phase.
14. **Coverage of code that only runs on Postgres.** The Postgres branches (scheme, engine options, sequences, row level security) never run in the tests, which could pull the backend's coverage under 80%. *Fix:* each is a small function or a migration step that a unit test runs without Postgres. `test_settings.py` covers the scheme and the engine options from the URL. `test_postgres.py` covers the sequence statements, compiled for Postgres, and the row level security, by rendering the migrations offline. Rendering runs `0002`'s Postgres branch, so it counts towards coverage too. The coverage report is read at the end of phase 1 for any Postgres line still missed.
15. **Render's build environment.** The service needs Node to build the frontend and uv for the backend, on one runtime. Render's docs say a Python service has uv when `uv.lock` is present, and Node and npm during the build. They don't say which Node version a Python service gets, or whether `NODE_VERSION` applies to one. *Fix:* `render.yaml` uses the Python runtime with the exact build and start commands in Part C. It asks for Node 24, and turns on npm's engine check, so an older Node fails the build at `npm ci` with a clear message, rather than half-working. Python comes from `.python-version`. `npm start` doesn't install anything, so the free plan's waking from sleep (DEPLOY-3) isn't slowed by an install. *Proof:* the first deploy, in the Deploy stage, with its build log's Node, Python and uv versions recorded in STATUS.md. If the Node there is older than 24, the fallback is to build the frontend with a pinned Node from npm (`npx -y node@24`), still in `render.yaml`.

## Proof

`npm run check` passes after each phase, with at least 80% unit test coverage, and never touches Supabase, with or without `.env` (success criterion 1). The tests below are what this change adds or changes.

### Unit tests: backend (pytest)

- **`test_auth.py`** (RULE-16): walks every route in the app (except `/api/health`) and checks that each refuses with `401` and changes nothing, when there's no token, an expired one, one signed with another key, one for another project (wrong issuer), one not for signed-in users (wrong audience), a token with `alg: none` or HS256, and a malformed header. A route added later is covered automatically. With a good token, the person comes from the token even when the body, the address or another header names someone else. An unknown `kid` fetches the keys once more; a failed fetch gives `503`.
- **`test_people.py`**: a first request adds the person; the same email and name write nothing; a new name or email updates the row and `updated_at`; two first requests at once leave one row. The shown name is the display name, or the email. Initials: "Maria Lopez" is ML, "Cher" is C, `maria.lopez@` is ML, `sam@` is S, `jo-ann_smith@` is JS. `GET /api/me` returns `{id, name, email, initials}`.
- **`test_who.py`** (RULE-17, WHO-2, WHO-3): adding each of the four records sets both fields to that person; a change by another person sets only `updated_by` and `updated_at`; ticking a follow-up Done and moving a deal on the board set them; the `stage_change` and `status_change` entries and a contact made a customer by a win are recorded against the person who made the change; other cards closing up on the board keep their `updated_by`. The sample data has both fields empty. A person's name stays on their records after they stop signing in. Responses carry `{id, name}` or `null`.
- **`test_settings.py`**: the stand-in with a Postgres URL refuses to start; an `http` `SUPABASE_URL` without the stand-in refuses; a `postgresql://` URL becomes `postgresql+psycopg://` with prepared statements off and `pool_pre_ping`; a missing setting names itself.
- **`test_postgres.py`** (Risks 1, 4 and 14), with no Postgres needed: every migration rendered offline as Postgres SQL turns on row level security for all six tables, makes `value_cents` a big integer, and holds no PRAGMA; the sequence statements compiled for Postgres name each record table's sequence and start it after the highest id, or at 1 when the table is empty; on SQLite there are none; `load()` asks for them after loading the standard and the large data set.
- **`test_serving.py`** (RUN-6): with a built `dist` folder in a temporary place, `/`, `/deals/7` and an unknown page get `index.html`; `/assets/...` gets the file; `/api/nope` gets a JSON `404`, never the page; with no `dist`, only the API answers.
- **`test_startup.py`** (SEED-1): a database with no tables gets the tables, `people` and the sample data; a database that has its tables, even empty, is never filled again; migration `0002` on a database from before this change keeps its rows, with both new fields empty.
- **`test_seed.py`** (SEED-4): the question names the host from `DATABASE_URL` and never the password; `--local` names `data/accountable.db`; anything but `yes` changes nothing; a reset keeps `people`.
- **`test_dashboard.py`**: recent activity carries who added each entry; the dashboard's queries compile for the Postgres dialect with no `strftime`, and with the sums cast to integers (Risk 2); a deal worth $10,000,000 at 100% is counted correctly.
- **`test_search.py`** (SEARCH-2, SEARCH-3): part of a name in any case finds an organization, a contact and a deal; names only (not email, industry or notes); `%` and `_` match themselves; leading and trailing spaces are ignored; an empty `q` gives three empty lists; at most five each; starts-with first, then A to Z ignoring case; the detail fields (industry, organization name or job title, stage and value).

### Unit tests: frontend (Vitest with Testing Library)

- **`auth/SignInScreen.test.tsx`** (AUTH-2): focus starts in Email; Enter in either field signs in; "Signing in…" while it works; each message in AUTH-2 word for word, under the field or above the fields; after a sign-in error the password is cleared and focused; the wrong-password message is the same for a wrong email; the session-ended note (AUTH-5) and the stand-in's note (RUN-5) show only when they should.
- **`auth/signInMessages.test.ts`**: invalid credentials, a `429`, a network failure and an unknown error each give the right message.
- **`auth/session.test.tsx`** (AUTH-3 to AUTH-5): unknown, then signed in or out from the client's events; a sign-out event from another tab signs this one out; signing out clears the query cache; a `401` reported by the API client signs out with the session-ended reason.
- **`api/client.test.ts`**: the token goes in `Authorization` on every request; a `401` tells the session; a `503` is an ordinary error and doesn't sign out (Risk 8); other errors are as before.
- **`App.test.tsx`** (AUTH-1): nothing until the session is known; signed out, any address (including an unknown one) shows the sign-in screen, the address stays the same and no API request is made; after signing in, the page at that address opens.
- **`components/WhoAdded.test.tsx`** (WHO-1, WHO-2): "Added by … on …", "Last changed by … on …" only after a change by someone, and "Added on …" with no name for the sample data.
- **`Timeline.test.tsx`, `RecentActivity.test.tsx`, the three record page tests**: the name after the linked record, the name alone, no name for sample entries, and `WhoAdded` at the end of the details.
- **`api/search.test.ts`, `components/SearchBox.test.tsx`** (SEARCH-1 to SEARCH-4): one request after a 150 ms pause, not one per key; an empty box makes no request; a slower answer to older text never replaces a newer one; the groups in order, with empty groups left out; the typed part in bold; the detail lines; "Searching…", the no-match message with the typed text, and "Couldn't search. Try again." with a working Try again; the first match highlighted; arrows move across groups; Enter and a click open the record, clear the box and close the list; one Escape closes, a second clears; Tab closes; the combobox's label.
- **`lib/mode.test.ts`** (MODE-1, MODE-2, MODE-5): `light`, `dark` and `system` are saved and applied; a missing, unknown or unstorable value means System; System follows the device's setting and its changes; Light and Dark ignore them.
- **`components/AccountMenu.test.tsx`, `api/me.test.ts`** (MENU-1, MENU-2): the initials and the screen-reader label from `/api/me`; the name and email, or the email alone; the current theme ticked; choosing a theme closes the menu and focus returns to the button; Sign out signs out without asking.
- **`Layout.test.tsx`** (APP-1): the search box and then the menu button at the right of the top bar, and no mode button.

### End-to-end tests (Playwright, signed in through the stand-in)

- **`e2e/auth.setup.ts`**: signs in as Sam Lee once through the screen; every other test reuses the session.
- **`e2e/sign-in.spec.ts`** (AUTH-1 to AUTH-5, RULE-16, success criterion 2): signed out, every section, a record page and an unknown address show the sign-in screen with the address unchanged and no data requested; every API route refuses without a token; signing in at `/deals/:id` opens that deal; each message in AUTH-2, with the stand-in's wrong password and with `429` and an unreachable service faked through `page.route`; the session survives a reload; signing out in one tab shows the sign-in screen in another; a `401` from the API shows the session-ended note at the same address; the stand-in's note shows.
- **`e2e/who.spec.ts`** (WHO-1, WHO-2, success criterion 3): Sam adds an organization, a contact, a deal and an activity, and each record page, timeline and the dashboard's recent activity shows "Sam Lee"; Maria changes the deal in her own browser context, and the page then shows "Last changed by Maria Lopez"; a moved card's stage change entry is Maria's; sample records show "Added on …" with no name.
- **`e2e/search.spec.ts`** (SEARCH-1 to SEARCH-4, success criterion 4): finds an organization, a contact and a deal by part of a name in mixed case, from several pages; the groups and details; no matches; a failed search faked through `page.route`; by keyboard alone (arrows, Enter, Escape twice, Tab) and by mouse.
- **`e2e/mode.spec.ts`** (MODE-1 to MODE-5, success criterion 5): System is the default and follows `page.emulateMedia({ colorScheme })` as the test changes it, without a reload; choosing Light or Dark ignores the device and survives a reload; a saved `light` or `dark` from before is kept; no flash on load, the sign-in screen included; blocked storage still switches for the visit; what's on screen is kept; the existing dark colors and Midnight panel checks.
- **`e2e/menu.spec.ts`** (MENU-1, MENU-2): the initials "SL" and the label "Account menu for Sam Lee"; the menu's contents in order; arrows, Enter, Space and Escape with focus back on the button; Sign out shows the sign-in screen at once.
- **`e2e/accessibility.spec.ts`, `e2e/keyboard.spec.ts`**: axe and the focus-ring contrast in light and dark on the sign-in screen (empty, with an error, session ended, stand-in note), the open search list (matches, none, failed) and the open menu.
- **`e2e/perf.spec.ts`** (PERF-1): on the large data set, the top bar's matches show within 300 ms of a pause in typing.
- **`e2e/light-colors.spec.ts`**: unchanged, and still passing (MODE-4).
- **Every end-to-end test** fails on a console error or warning, and now also on any request that leaves the computer (RUN-4).

### By hand

Recorded in `docs/STATUS.md`, since the tests never touch Supabase:

- `npm run check` with and without `.env`, the same result (criterion 1).
- `npm run dev` with no `.env`, then with one setting missing: the plain message names it and mentions `npm run dev:local` (RUN-1). `npm run dev:local` with no `.env` and no connection (RUN-2, RUN-5).
- On a new Supabase project: the migrations create the tables with row level security on, and the publishable key can't read them through Supabase's Data API (decision 25); sample data loads; adding one of each record works (Risk 1); a big deal shows on the dashboard (Risk 2); `npm run seed` asks with the host and keeps people (SEED-4).
- One real access token, decoded, to confirm the display name is at `user_metadata.display_name` (Risk 7).
- Two real people in two browsers: signing in, the session renewing, each other's names on records and timelines, search, the menu and sign-out (criteria 2 to 5, Risk 12).
- A display name changed in Supabase's dashboard shows after the session renews; a removed person is locked out within the hour (AUTH-6).
- `npm run build` and `npm start` at `http://localhost:8000`, signed in against Supabase (RUN-6, criterion 6). The built JavaScript holds no `DATABASE_URL` (Risk 6).
- In the Deploy stage: the same on Render, including its health check, `TZ` and the first visit after it sleeps (DEPLOY-1 to DEPLOY-3). The build log's Node, Python and uv versions go in STATUS.md (Risk 15).
- Unit test timings, each under a second on this computer (Risk 13).
