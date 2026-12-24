# Status

## Where we are

The MVP is built and committed on the `mvp` branch. All nine phases of `docs/changes/mvp/plan.md` are done. It was reviewed against `docs/REVIEW.md`, and the fixes below are in.

Dark mode is built, following all five phases of `docs/changes/dark-mode/plan.md`, and merged into `main`. It was reviewed against `docs/REVIEW.md`, the fixes below are in, and the person checked it by hand. `npm run check` passes: the two type checks, 394 Vitest tests (99% line coverage), 175 pytest tests and 83 Playwright tests, including the speed checks.

On the `multi-user` branch, phase 1 of `docs/changes/multi-user/plan.md` (sign-in and the database) is built and `npm run check` passes. It waits for the person's check by hand and commit before phase 2. See [Sign-in, search and a user menu](#sign-in-search-and-a-user-menu-multi-user-branch).

## How to run it

You need **Node 24 or later** and **[uv](https://docs.astral.sh/uv/)**. Nothing else: uv installs Python and the backend's packages itself. `.nvmrc` asks for Node 24, which is also nvm's default on this Mac.

- **Start:** `npm run dev`, then open `http://localhost:5173`. It needs a `.env` at the top of the repo with `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (copy `.env.example`); without one it names what's missing. `npm run dev:local` needs no `.env`: it runs on `data/accountable.db` with a stand-in sign-in, as sam@example.com or maria@example.com with the password `local-only`. The first run installs the npm packages, Python and the Python packages, and creates the tables with the sample data. Later runs skip what's already there. Ctrl+C stops everything. `npm run build` then `npm start` serves the built app at `http://localhost:8000`.
- **Test:** `npm test` runs the type checks, Vitest, pytest and Playwright, and stops at the first failure. `npm run test:unit` skips Playwright; `npm run test:e2e` runs only Playwright. The tests use their own ports (8100 and 5273) and their own database in `e2e/.tmp/`, so they never touch your data and can run while `npm run dev` is running.
- **Check:** `npm run check` runs gitleaks (every branch's history and the working tree, allowing only the git-ignored `.env`), Prettier and ESLint for the frontend, ruff format and ruff check for the backend, ty, and everything in `npm test`. It runs every step even after a failure, then lists what failed. The unit tests must cover at least 80% of the code: lines, statements, functions and branches in the frontend, and lines in the backend. `npm run check:quick` skips the end-to-end tests. `npm run format` fixes the formatting. gitleaks must be installed (`brew install gitleaks` on a Mac, `winget install -e --id Gitleaks.Gitleaks` on Windows).
- **Reset the data:** `npm run seed` asks before it deletes everything and loads the sample data, naming the database's host; people are kept. `npm run seed -- --local` resets `data/accountable.db`. `npm run seed -- --yes` skips the question. `npm run seed -- --large` loads the large set used for the speed checks.

With `npm run dev` the data lives in the Supabase project named in `.env`. With `npm run dev:local` it lives in `data/accountable.db`, which git ignores.

## Done

- The spec: the whole product as it stands today. `docs/spec.md` is a short summary with an index, and the detail is in one file per area in `docs/specs/`. The MVP's intent and build plan are in `docs/changes/mvp/`.
- The backend (`backend/accountable/`): FastAPI with SQLAlchemy Core on SQLite. It has the records and business rules, the API, the dashboard figures from SQL, and the standard and large sample data.
- The frontend (`frontend/src/`): React with Vite. It has the dashboard, the pipeline board with drag and drop by mouse and keyboard, the three tables, the three record pages, and the forms, timelines and follow-ups.
- The tests: unit tests next to the code they test, and end-to-end tests in `e2e/`. The plan's Proof section is covered, including the accessibility, keyboard, empty-state and speed tests.
- The docs were reorganized for future changes: each change has its own folder, `docs/changes/<branch name>/`, and `docs/spec.md` now describes the whole product as built. The review's small gaps against the spec (no message after a board move, forms accepting cents, the win-rate note's wording, the contact page's "New deal" button, and "View as table" only on the two monthly charts) are now written into the spec as the product's behavior.
- **The spec is split by area** (on the `multi-user` branch, before its design): `docs/spec.md` keeps the product, the shared record fields and an index of the areas, their IDs and the design decisions. The detail moved, word for word, to `docs/specs/`: `app.md`, `organizations.md`, `contacts.md`, `deals.md`, `pipeline.md`, `activities.md`, `dashboard.md`, `setup.md`, `architecture.md` and `visual-design.md`. Only the links and the references to section numbers changed. Each decision keeps its number. `AGENTS.md`, `docs/REVIEW.md` and the `reviewer` and `ui-check` agents now point at the area files, and a review checks that a change keeps the area files it affects and the index up to date.

## Sign-in, search and a user menu (multi-user branch)

- **Designed.** The spec describes Accountable with this change in it, following `docs/changes/multi-user/intent.md`: a new area file, `docs/specs/people.md` (signing in, the person record, who added and last changed each record), and changes to `app.md` (search, the menu, System theme, shared data), `setup.md` (Supabase, `npm run dev:local`, `npm start`, deploying to Render), `architecture.md`, `visual-design.md`, the record areas and `docs/spec.md`. New decisions 20 to 25; decisions 7, 12 and 17 are rewritten.
- **Planned.** `docs/changes/multi-user/plan.md` has the four sections. **Files that change** splits the work into eight parts (backend platform, backend records, scripts and test harness, frontend sign-in and shell, frontend "who added it", search, the menu and themes, and docs), with each file in exactly one part, so different agents can build parts side by side. **Order of work** runs three phases, sign-in and the database, then search, then the menu, each ending with `npm run check` and a stop for a check by hand and a commit. **Risks** lists 15, each with its fix and how it's proved. Two of them are bugs the current code would hit on Postgres: the sample data sets its own ids, so Postgres's id sequences would stay at 1, and the dashboard groups months with SQLite's `strftime`. **Proof** lists the pytest, Vitest and Playwright tests and the checks by hand.
- **Decisions taken while planning (23 December 2026):**
  - Row level security is turned on by raw SQL in the migration, on Postgres only, as a second named exception to "no raw SQL" beside the SQLite PRAGMAs. architecture.md will name it.
  - Search ignoring case only for ASCII letters on SQLite, where Postgres also does it for letters like "Ö", is accepted. Nothing is built for it.
  - The Supabase project is brand new, so it signs tokens with published asymmetric keys; only where it puts the display name is left to check by hand.
  - New dependencies: `psycopg[binary]` and `pyjwt[crypto]` for the backend, `@supabase/auth-js` for the frontend. The plan makes the case for each.
- **Phase 1 (sign-in and the database) is built, committed and merged into `main` (24 December 2026, at the person's request, before the check with two real people and before phases 2 and 3).** Until those phases are built, the spec on `main` also describes search and the user menu, which aren't there yet. It was built by an agent team, one agent for each of parts A to E, each editing only its own files. `npm run check` passes: 460 Vitest tests (99% line coverage), 312 pytest tests (98% coverage) and 105 Playwright tests, with gitleaks, Prettier, ESLint, ruff, ty and both type checks clean. The slowest unit test takes 0.36 seconds (Risk 13). The only backend lines the tests don't run are migration `0002`'s downgrade.
  - **Backend:** `settings.py` reads `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `ACCOUNTABLE_AUTH_STAND_IN`, and refuses the stand-in with a database that isn't SQLite, or an `http` Supabase address without it. `db.py` works on SQLite or Postgres (through Supabase's pooler: psycopg, no prepared statements, `pool_pre_ping`). Migration `0002` adds `people`, `created_by` and `updated_by`, widens `value_cents` to a big integer and, on Postgres only, turns on row level security for all six tables. `auth.py` checks every route except `/api/health` (RULE-16), `GET /api/me` answers, and the built frontend is served when `frontend/dist` exists (RUN-6). Every write records who made it (RULE-17), the dashboard's months and sums work on Postgres, and the seed moves Postgres's id sequences past the sample data's ids (Risk 1). `test_postgres.py` checks the Postgres-only SQL without a Postgres.
  - **Scripts and deploy:** `.env` is loaded by the Node scripts (`scripts/env.mjs`). `npm run dev:local` runs on `data/accountable.db` with the stand-in for Supabase Auth (`scripts/auth-stand-in.mjs`) and needs no `.env`. `npm run build`, `npm start`, `.env.example` and `render.yaml` are in.
  - **Frontend:** the sign-in screen, the session (kept in this browser, shared between tabs), the token on every request, a `401` showing the session-ended note and a `503` treated as an ordinary failed request. Record pages show "Added by …" and "Last changed by …", and timelines and recent activity show who added each entry.
  - **End-to-end tests:** they sign in once through the stand-in (port 8200) and reuse the session; every existing test passes signed in. New: `sign-in.spec.ts` (AUTH-1 to AUTH-5, RULE-16), `who.spec.ts` (WHO-1, WHO-2), and the sign-in screen's four states in the accessibility and keyboard checks, in both modes. A test now also fails on any request that leaves the computer.
- **Browser test (23 December 2026):** an agent drove Chrome through the Playwright MCP server against a copy of `data/accountable.db`, with the stand-in, at 1440 and 1024 wide. Nothing broken. The copy, from before this change, migrated to `0002` and kept its 40 deals, with nobody recorded on them. Sign-in (AUTH-1, AUTH-2 word for word, AUTH-3 to AUTH-5), who added and changed each record (WHO-1, WHO-2, RULE-17, including board moves by drag, keyboard and the Move to menu, a follow-up ticked Done, a win making a lead a customer, and cards that close up keeping their `updated_by`), and a regression pass over every section, form, delete dialog, chart, the mode button and keyboard use all held. No unexpected console errors, and no request left the computer. Not testable with the stand-in: AUTH-6, WHO-3 and a session renewing itself. Its points, for the person to decide:
  - On the dark sign-in screen the Midnight square of the brand mark nearly disappears against the page; only the Sea Green check reads. It matches the spec.
  - The stand-in note wraps the password as "local-" / "only." at 1440.
  - After signing in, focus lands on the page body, not the page's heading. The spec doesn't say where it goes.
  - A sample contact is named "Maria Lopez", like the stand-in person, so on timelines a linked contact and "· Maria Lopez" can look alike.
  - Older than this change: `/deals/abc` shows Not found with the title "Deal · Accountable", and the pipeline scrolls sideways at 1024 wide.
- **Checked against the real Supabase project (24 December 2026), without signing in:** `.env` and the Supabase connection name the same project, and `DATABASE_URL` uses the pooler. `npm run dev` on the empty project created all six tables at migration `0002` and loaded the sample data, with no one recorded on it (SEED-1, WHO-2). `value_cents` is a `bigint`, and every id sequence starts after the sample data's highest id (Risk 1). Row level security is on for all six tables with no policies, and the publishable key's reads and an insert through Supabase's Data API all get `401` (decision 25). `npm run seed` names the host, never the password, and changes nothing without `yes` (SEED-4). Supabase's own sign-up is turned off. `npm run build` then `npm start` serves pages, assets, a JSON `404` for unknown `/api` paths and refuses the API without a token (RUN-6); the built JavaScript holds no part of `DATABASE_URL` (Risk 6). Supabase's security advisor flags leaked password protection as off, a dashboard setting (Authentication) worth turning on before the team uses it.
- **gitleaks skips `frontend/dist/`** (`.gitleaks.toml`), like `.env`: it's git-ignored, and the built JavaScript carries the publishable key, which is public, so `npm run check` failed after any local `npm run build`. A planted key elsewhere in the tree is still caught.
- **Waiting on the person (the stop at the end of phase 1):**
  - `npm run dev:local`: sign in as both made-up people (sam@example.com and maria@example.com, password `local-only`). Nobody has looked at the sign-in screen in a real browser yet, in either mode.
  - On Supabase, signed in: two real people (with display names) see each other's names; add one of each record (Risk 1); a big deal on the dashboard (Risk 2); one real token decoded to confirm the display name is at `user_metadata.display_name` (Risk 7); the same on `npm start`.
- **Where phase 1 differs from the plan:**
  - On SQLite, `created_by` and `updated_by` have no database link to `people`; on Postgres they do. Alembic can't add one to an existing SQLite table without copying it, which with foreign keys on would empty the rows that point at it.
  - The backend needs only `DATABASE_URL` and `SUPABASE_URL` to start. `SUPABASE_PUBLISHABLE_KEY` is optional there, and sent as `apikey` when the signing keys are fetched.
  - Making the tables and loading the sample data happen in one transaction, so a failed first load on Postgres doesn't leave empty tables that are never filled. `npm run seed`'s reset is one transaction too.
  - The keys are fetched again for an unknown key id at most every 30 seconds, so made-up key ids can't flood Supabase.
  - The built frontend is served with FastAPI's own `app.frontend()` (FastAPI 0.165). It gives `index.html` only to a browser asking for a page; a missing file under `/assets` gets a `404`. A side effect: an unsupported method on a real route, such as `PUT /api/deals/1`, gets `404` rather than `405`. `/docs`, `/redoc` and `/openapi.json` are off, since every address outside `/api` belongs to the frontend.
  - A refused request gets `401 {"detail": "Sign in to carry on."}`. A token with no email is refused. A body that isn't valid JSON gets `422` before the sign-in check runs; it says nothing about the data.
  - `rules.insert_at_top` doesn't take the person: the create or stage change that calls it already records them. The organizations list's money sums are cast to whole numbers too, like the dashboard's.
  - Moving a deal within its own column now sets its `updated_by` and `updated_at`, as RULE-17 asks. Before, such a move changed nothing on the deal.
  - "Last changed by …" shows when `updated_by` is set and the record was changed later than it was added, or by someone else. The API sends times to the second, so the same person changing a record in the same second they added it shows no "Last changed" line.
  - Sign-out ends the session in this browser only (scope `local`, AUTH-4). The session is kept in `localStorage` under `accountable-auth`. The browser makes only three calls to the sign-in service: sign in, renew and sign out. The stand-in answers exactly those, plus `/user` and the key set; anything else gets a `404` and a line in its output.
  - The end-to-end tests keep the saved session in the system's temp folder, not `e2e/.tmp/`, and delete it after every run, so a stopped run can't leave a token in the repo for gitleaks to find. The check for requests leaving the computer only listens; blocking would turn off Chrome's cache and slow the speed tests.
  - `e2e/mode.spec.ts`'s blocked-storage test signs in on its page first: with storage blocked, the session can only be kept in memory, so the saved one isn't read. The app works once signed in. The phase 3 rewrite of that file keeps this.
  - Until the menu exists (phase 3), `sign-in.spec.ts` signs out by calling the app's `signOut()` directly. Its list of API routes is written out (there's no OpenAPI list to read); phase 2 adds `GET /api/search` to it. `test_auth.py` walks every route on its own.
  - Files outside the plan's list: `frontend/src/test/fakeAuth.ts` (the shared fake auth client for unit tests), `e2e/auth.teardown.ts` (deletes the saved session), and `created_by: null, updated_by: null` added to hand-built records in `lib/rules.test.ts`, `OrganizationForm.test.tsx` and `OrganizationsPage.test.tsx`.
  - The spec now says: `settings.py` in the repo layout, row level security as the second exception to "no raw SQL", `value_cents` as a big integer, the `503` when the sign-in service can't be reached (architecture.md); the stand-in's ports (setup.md); and two rows in AUTH-2's table: a server error counts as "can't be reached", and any other failure shows "Couldn't sign in. Try again." (people.md).
- **Open questions:**
  - **AUTH-5 and a failed renewal.** AUTH-5 says a session that can't renew shows the sign-in screen with "Your session has ended." As built, the note shows when the backend refuses a request (`401`). When the auth client itself fails to renew (a revoked refresh token, say), it signs the browser out at once, and the sign-in screen shows without the note, because the app can't tell that from a sign-out in another tab (AUTH-4), which shouldn't show it. Either the spec says so, or the app needs another way to tell them apart.
  - On timelines, a screen reader hears the linked record and then the name, with nothing saying it's who added the entry. A hidden "Added by " would say so. Left as the spec has it for now.
- Next, after the commit: phase 2, search.

## Dark mode (dark-mode branch)

- **The mode button** at the right of the top bar, on every page, switches the whole app at once and keeps the choice in `localStorage` under `accountable-mode` (MODE-1, MODE-2). An inline script in `index.html` reads the saved mode and applies it before anything loads, so a dark page doesn't flash light; `src/lib/mode.ts` saves and changes it after that.
- **Every color is a token** in `src/styles/tokens.css`, with the light values on `:root` and the dark values on `:root[data-mode="dark"]`. No CSS module or component has a color of its own any more. Charts re-read the tokens when the mode changes, and Sonner's messages take theirs through the `<Toaster>` style prop.
- **Light mode is unchanged, apart from the focus rings inside solid fills** (spec decision 19, from the review). `e2e/light-colors.spec.ts` records the computed colors of 61 parts (page, panels, ink, buttons, badges, the board, menus, dialogs, chart marks, tooltips and a message), and passes against `main`'s code and this branch alike.
- **The proof:** `e2e/mode.spec.ts` covers the toggle, remembering, defaults, no flash, blocked storage, keeping what's on screen, the dark colors, the unchanged Midnight panels and charts redrawing. `e2e/accessibility.spec.ts` runs axe on every page and on the dialog and table in both modes, plus an open menu, both chart tooltips and a message in dark mode. Axe found nothing in dark mode, so no token needed changing.
- **Screenshots** at 1440 × 900 with the sample data: `docs/changes/dark-mode/dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png` and `pipeline-dark.png`.
- **Checked in Chrome, through Playwright screenshots, on 6 December 2026:** every page in dark mode, the row menu, the form dialog with errors, the record picker, the stage list, the activity dialog, both chart tooltips, the white revenue table, a message, a card mid-drag, and the focus rings in the Midnight panel, on a raised menu and on the stage chip. Every end-to-end test fails on any console error or warning, in both modes. The plan's by-hand pass, the person using the app end to end in both modes, was done before the merge, and found nothing to fix.
- **Where the build differs from the plan:**
  - `useTokens` adds `white` only, not `raised`: the chart tooltips are HTML, so they use the token in CSS. It keeps the tokens in state and reads them again when the mode changes, because a memo keyed on the mode is flagged by the React Hooks lint rule.
  - Each stage has a `fillTone` (`light`, `dark` or `strong`) that picks the "+" wash on its column heading, in place of the string comparison in `Column.tsx`.
  - The focus ring inside solid fills is a `.solid-fill` class in `global.css`, which the board's column headings and the stage chip use, like `.midnight` for the Midnight panel (see the review below).
  - The record picker's search box now has a transparent background. It was the browser's default white, which looks the same in light mode but would have turned the browser's dark grey in dark mode.
  - `e2e/colors.ts` holds the helpers the color tests share: `readStyle`, `contrast` and `firstDoneFollowUpDeal`.

### Review of the dark-mode branch

The review against `docs/REVIEW.md` found one Important bug. It's fixed, along with two older bugs it turned up and one piece of dead code:

- **Important, fixed:** in dark mode, the focus ring on Won's "+" was Cerulean on Sea Mist, 2.7:1, below 3:1. The ring sits on the heading pill, not the page. The same was already true in both modes for the other five pills (1.3 to 2.5:1). Now a ring inside a solid fill takes the fill's text color (`.solid-fill`, spec decision 19), so every "+" and the stage chip's × are 5.0:1 or more. The person agreed to this light-mode change. `e2e/keyboard.spec.ts` now checks the contrast of every focus ring it tabs to, in both modes, against what's behind it, and separately each "+" and the chip's ×.
- **Older bug, fixed:** with no wins, the revenue chart's "View as table" showed its message in Sea Mist on the white box (1.5:1), because a `.midnight` rule beat the light-surface scope. That rule is gone, so the message is `--ink-muted` (5.3:1). `e2e/empty-states.spec.ts` now runs axe on the empty pages, charts and chart tables in both modes.
- **Dead code, removed:** `readSavedMode()` in `src/lib/mode.ts` was only called by its tests. `index.html` is the only place that reads the saved mode.
- **Checked, not changed:** `e2e/light-colors.spec.ts` went in with the color changes rather than in a commit of its own, as the plan asked. So it was run against `main`'s code in a separate worktree, where all 7 tests pass: the recorded values really are the colors from before dark mode.

## Checked by hand

These can't run in `npm test`. They were checked on this Mac on 5 December 2026.

- **RUN-1, a fresh copy:** the files git would commit were copied to a new folder, with no `node_modules`, `.venv` or `data/`. In that folder, `npm run dev` installed the npm packages, created `.venv` and a database with the sample data (40 deals), and printed the address. It took 19 seconds, but npm and uv already had the packages in their caches. A machine with empty caches downloads them first. Linux and Windows were not checked.
- **RUN-2, offline:** `npm run dev` was run again in a macOS sandbox that blocked every connection except localhost. It started in 3 seconds. Instrument Sans, Instrument Serif and JetBrains Mono all loaded, the icons showed, and the browser made no request outside localhost.
- **RUN-3, Ctrl+C:** a SIGINT was sent to the whole process group, as a terminal's Ctrl+C does. Afterwards no `uvicorn`, `vite` or `dev.mjs` process was left, and ports 5173 and 8000 were free.
- **RUN-4, tests alongside development:** `npm test` passed while `npm run dev` was running. The dev database's deals, contacts, organizations and activities were the same before and after.
- **PERF-1, on the large set:** `perf.spec.ts` measures each check against the Vite development server, which is slower than a production build.

  | Check | Measured | Limit |
  | --- | --- | --- |
  | Opening a section | 63–238 ms | 1 s |
  | A search keystroke | 21–95 ms | 100 ms |
  | A sort click | 31–93 ms | 100 ms |
  | A dropped card showing in its new column | 17–57 ms | at once (the test allows 100 ms) |
  | `/api/dashboard` | 19–25 ms | 500 ms |

  On a heavily loaded machine, the search and sort timings could go over the limit. Profiling shows most of that time is React's development build mounting each row's Radix menu. If the test becomes flaky, mount the row menu only when it's opened.

## Where the build differs from the plan

- **Tints are 8%, not 15%.** At the spec's 15%, the `-ink` text on badge and hover tints fell just short of WCAG AA. The tints in `frontend/src/styles/tokens.css` are mixed at 8% instead.
- **Extra frontend files the plan doesn't name:**
  - Components: `RecordLayout`, `PageHeader`, `LoadState`, `DealList`, `DoneCheckbox`, `activityIcons` and `returnFocus` in `components/`.
  - `lib/searchParams.ts`.
  - `chartData.ts` and `ChartTooltip.tsx` in `pages/dashboard/`.

  They hold code that would otherwise be repeated across pages.
- **The address is written from `window.location`.** React Router 7 applies address changes in a transition, so its `setSearchParams` could act on stale values and drop a filter. `useUpdateSearchParams` builds the new address from `window.location.search` instead. The table's search box also keeps its own text, so fast typing never loses a character.
- **Deletes don't refetch the deleted record.** After a delete, `useDelete` only marks that record's own queries stale, so the browser doesn't log a 404 for a record that's gone (APP-4).
- **The board:**
  - Each column renders its cards in batches of 20 and loads more as you scroll, to keep drops fast with the large set.
  - The keyboard sensor has its own coordinate getter, because sub-pixel rounding made the right arrow pick a card in the same column.
  - Collision detection tries the pointer first, then overlap, then the closest card in the column.
- **The follow-up list was built in Phase 6**, with the activities, rather than with the dashboard.
- **Small accessibility fixes:**
  - The Delete button in the delete dialog uses `aria-disabled`, not `disabled`, while it checks for linked records, so the keyboard can still reach it.
  - The link in the board's 90-day note is underlined, because axe flags links in a sentence that differ by color alone.
- **Sorting:** columns default to TanStack's `basic` sort, and text columns share one `Intl.Collator`. TanStack's automatic choice for strings was too slow on the large set.
- **Test setup:**
  - Playwright starts its frontend with `--bypass-lock`, because Vite 8 otherwise refuses to start while `npm run dev` is running.
  - `perf.spec.ts` is a separate Playwright project that runs after the others, because it loads the large data set.

## Fixes from the first review

The review against `docs/REVIEW.md` found one Important bug, which is fixed, and these minor bugs, which are also fixed:

- **The deal form saved a different probability or close date from the one it showed.** When the stage changes, the edit form now always sends the probability and close date on screen. Before, a value typed back to its original wasn't sent, and the backend filled in the stage's own (RULE-2, RULE-3). Moving a Won deal to Lost keeps the close date shown. Choosing Won and then an open stage puts the old close date back.
- **A failed refresh no longer replaces a page that had already loaded** with "Couldn't load…". Pages show the error only when they have nothing to show.
- **A timeline that can't load says so**, with Try again, instead of "Loading the timeline." forever.
- **The delete dialog won't delete if it couldn't count the linked records** (DEL-1). It says so and offers Try again.
- **The deal form shows server errors on the organization and main contact fields**, and moves focus to them. The pickers now pass their button to the form, which also fixes focus on the contact form's organization field.
- **A failed "Move to" no longer leaves a focus target behind** that would grab focus on a later move.
- **Ticking Done twice quickly sends one request**, not two.
- **Record pages list deals the way the code says:** open deals by close date (undated last), then closed deals newest first.
- **`e2e/keyboard.spec.ts` was flaky.** It pressed Tab before focus came back from the organization list, and Enter on Delete before the linked records were counted. It now waits for both, as a keyboard user would.

## The checks (harness branch)

- `npm run check`, `npm run check:quick` and `npm run format`, with their steps in `scripts/steps.mjs`. The configs are `frontend/eslint.config.js` (typescript-eslint, React Hooks and jsx-a11y recommended rules, complexity 15), `frontend/.prettierrc.json`, `[tool.ruff]`, `[tool.ty]` and `[tool.coverage]` in `pyproject.toml` (C901 at 15), the coverage thresholds in `frontend/vite.config.ts`, and `.gitleaks.toml`.
- What the checks found is fixed, without disabling rules: the three forms over complexity 15 were split into helpers, `seed.build_standard` was split into helpers that produce the same data, new rows' ids come from one `insert_row` helper, the board no longer writes refs during render, `any` was replaced with real types, and the record picker shows its error state through `aria-describedby` and `data-invalid`, since buttons can't take `aria-invalid`.
- Frontend unit test coverage went from about 57% to over 97%, with new behavior tests for the pages, components and API client.
- Hooks and CI:
  - **Git pre-commit (`lefthook.yml`)**: formats the staged files with Prettier and ruff format and adds the fixes to the commit, then runs ESLint and ruff check on the staged files, the type checks whose files are staged (tsc for the frontend, tsc for the end-to-end tests, ty), and gitleaks on what's staged. It skips the tests and takes about 3 seconds. `npm install` installs it (lefthook is a dev dependency, plus a `prepare` script). `git commit --no-verify` skips it.
  - **Claude Code Stop hook (`.claude/hooks/check-on-stop.mjs`)**: runs `npm run check:quick` when Claude finishes a turn, about 20–30 seconds. If it fails, it blocks the stop and sends Claude the output of the failing checks. It blocks only once: when Claude stops again, it lets it stop.
  - **GitHub Actions (`.github/workflows/ci.yml`)**: one job, `check`, on every push to any branch. It installs gitleaks 8.30.1 (checking the download's checksum) and scans every branch's history and the working tree first, so a leaked secret fails the run before anything else is installed. Then it installs Node from `.nvmrc`, the latest uv, and the npm packages, and runs `npm run check:quick`: every check except the end-to-end tests, which took most of each 15-minute run. The end-to-end tests, including the speed checks in `perf.spec.ts`, run only locally, in `npm run check` and before each merge. `perf.spec.ts` is still left out wherever `CI` is set, because on its first run in CI the search and sort check took 101.8 ms against its 100 ms limit. It uses no secrets.
  - **Claude Code PreToolUse hook (`.claude/hooks/protect-env.mjs`)**: blocks Edit, MultiEdit, Write and NotebookEdit on any file named `.env`. For Bash it's a best effort: it blocks commands that name `.env` and redirect into it or run a file-changing command (`rm`, `cp`, `sed`, `tee` and so on). It can't catch everything (a Python one-liner, say), and it can block a harmless command that mentions `.env` alongside `cp` or `rm`.

## Subagents (subagents branch)

Two Claude Code subagents, in `.claude/agents/`, both on Sonnet. Neither changes code. This is a setup change, so it has no `docs/changes/` folder.

- **`reviewer`**: reviews the current branch against `main`, including uncommitted work, with `docs/REVIEW.md`, and reports Important findings, at most five nits and open questions. It has Read, Grep, Glob and Bash. A PreToolUse hook in its frontmatter (`.claude/hooks/readonly-bash.mjs`) lets Bash run only read-only commands: a short list of programs and git subcommands, without their writing options, joined by pipes, `&&` or `;`. It blocks redirects into files, command substitution (also inside double quotes), loops and anything else. It is a guard against mistakes, not a sandbox: a git diff or textconv driver set in the repo's config would still run.
- **`ui-check`**: opens the running app (`npm run dev`, `http://localhost:5173`) with the Playwright MCP server at 1440 × 900, and checks every section, one record page of each kind and "Not found", in light and dark mode, against the brand skill (preloaded) and `docs/spec.md`. It reports Broken, Off-brand and Minor findings with screenshots, saved as `.playwright-mcp/ui-check-<page>-<mode>.png` (a bare filename would land in the project root). It has no file-editing tools, and is told not to save, delete, move cards or reset data, since it uses the person's own database. If the app isn't running, it says so and stops. The Playwright MCP server is configured in the user's own Claude Code settings, not in this repo.
- Both were run once on this branch. The reviewer found four ways around the first version of the read-only hook, which are fixed, with the hook checked against 44 commands. ui-check covered all 10 pages in both modes with no console errors and nothing broken or off-brand; its minor points are under Next. Neither changed the repo or the data. Each ui-check run also leaves about 50 console and page snapshot files in `.playwright-mcp/`, which git ignores.

## Next

- Possible bug found while writing tests, not yet checked in a browser: a click on a deal card straight after a pointer drag may open the deal page with a full page load, because dnd-kit stops the click before React's handler can cancel it (`DealCard.tsx`).

- From the review, still open:
  - **Two quick board moves that both fail** can leave the first one showing until the next refresh. This is rare, and it needs a different way to undo optimistic moves.
  - **After deleting from a row menu, focus lands on the page**, because the menu's button is gone (A11Y-2). This needs a rule for where focus goes instead.
  - **The backend doesn't check the `Host` header.** A page using DNS rebinding could read the API. Adding `TrustedHostMiddleware` for `localhost` and `127.0.0.1` would close it.
- Check `npm run dev` on Linux and Windows (RUN-1 says it works the same there). Only macOS was checked.
- From the first ui-check run, all minor and in both modes:
  - **Pipeline:** a tall column is cut off mid-card at the bottom of the board, with nothing to show there's more, and the Won and Lost footer notes sit at different heights.
  - **Timelines on record pages:** entries with a "…" menu have their time about 16px left of entries without one.
  - **Contacts and Organizations tables:** an empty email, phone, organization or website leaves a blank cell, with no dash.
  - **Dashboard:** "Pipeline by stage" stretches to the height of "Deals won" beside it, leaving about 80px empty.
  - **Deal dialog:** the Stage field is a native select, with a different chevron and padding from the pickers beside it.
  - **Phone numbers** are in Instrument Sans. The brand puts numbers in JetBrains Mono, but the spec's list of mono text doesn't name phone numbers, so this is a choice to make.

## Later

- The code is grouped by layer for now (`routers/`, `rules.py`, `schemas.py`, and `api/queries.ts` in the frontend), as the spec says. If new areas such as quotes and invoices make those shared files large, regroup the code by area, one module or folder per area. Not before.
