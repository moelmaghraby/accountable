# Status

## Where we are

The MVP is built and committed on the `mvp` branch. All nine phases of `docs/changes/mvp/plan.md` are done. It was reviewed against `docs/REVIEW.md`, and the fixes below are in.

Dark mode is built, following all five phases of `docs/changes/dark-mode/plan.md`, and merged into `main`. It was reviewed against `docs/REVIEW.md`, the fixes below are in, and the person checked it by hand. `npm run check` passes: the two type checks, 394 Vitest tests (99% line coverage), 175 pytest tests and 83 Playwright tests, including the speed checks.

## How to run it

You need **Node 24 or later** and **[uv](https://docs.astral.sh/uv/)**. Nothing else: uv installs Python and the backend's packages itself. `.nvmrc` asks for Node 24, which is also nvm's default on this Mac.

- **Start:** `npm run dev`, then open `http://localhost:5173`. The first run installs the npm packages, Python and the Python packages, and creates the database with the sample data. Later runs skip what's already there. Ctrl+C stops everything.
- **Test:** `npm test` runs the type checks, Vitest, pytest and Playwright, and stops at the first failure. `npm run test:unit` skips Playwright; `npm run test:e2e` runs only Playwright. The tests use their own ports (8100 and 5273) and their own database in `e2e/.tmp/`, so they never touch your data and can run while `npm run dev` is running.
- **Check:** `npm run check` runs gitleaks (every branch's history and the working tree, allowing only the git-ignored `.env`), Prettier and ESLint for the frontend, ruff format and ruff check for the backend, ty, and everything in `npm test`. It runs every step even after a failure, then lists what failed. The unit tests must cover at least 80% of the code: lines, statements, functions and branches in the frontend, and lines in the backend. `npm run check:quick` skips the end-to-end tests. `npm run format` fixes the formatting. gitleaks must be installed (`brew install gitleaks` on a Mac, `winget install -e --id Gitleaks.Gitleaks` on Windows).
- **Reset the data:** `npm run seed` asks before it deletes everything and loads the sample data. `npm run seed -- --yes` skips the question. `npm run seed -- --large` loads the large set used for the speed checks.

The data lives in `data/accountable.db`, which git ignores.

## Done

- The spec: the whole product as it stands today. `docs/spec.md` is a short summary with an index, and the detail is in one file per area in `docs/specs/`. The MVP's intent and build plan are in `docs/changes/mvp/`.
- The backend (`backend/accountable/`): FastAPI with SQLAlchemy Core on SQLite. It has the records and business rules, the API, the dashboard figures from SQL, and the standard and large sample data.
- The frontend (`frontend/src/`): React with Vite. It has the dashboard, the pipeline board with drag and drop by mouse and keyboard, the three tables, the three record pages, and the forms, timelines and follow-ups.
- The tests: unit tests next to the code they test, and end-to-end tests in `e2e/`. The plan's Proof section is covered, including the accessibility, keyboard, empty-state and speed tests.
- The docs were reorganized for future changes: each change has its own folder, `docs/changes/<branch name>/`, and `docs/spec.md` now describes the whole product as built. The review's small gaps against the spec (no message after a board move, forms accepting cents, the win-rate note's wording, the contact page's "New deal" button, and "View as table" only on the two monthly charts) are now written into the spec as the product's behavior.
- **The spec is split by area** (on the `multi-user` branch, before its design): `docs/spec.md` keeps the product, the shared record fields and an index of the areas, their IDs and the design decisions. The detail moved, word for word, to `docs/specs/`: `app.md`, `organizations.md`, `contacts.md`, `deals.md`, `pipeline.md`, `activities.md`, `dashboard.md`, `setup.md`, `architecture.md` and `visual-design.md`. Only the links and the references to section numbers changed. Each decision keeps its number. `AGENTS.md`, `docs/REVIEW.md` and the `reviewer` and `ui-check` agents now point at the area files, and a review checks that a change keeps the area files it affects and the index up to date.

## Sign-in, search and a user menu (multi-user branch)

- **Designed, not built.** The spec describes Accountable with this change in it, following `docs/changes/multi-user/intent.md`: a new area file, `docs/specs/people.md` (signing in, the person record, who added and last changed each record), and changes to `app.md` (search, the menu, System theme, shared data), `setup.md` (Supabase, `npm run dev:local`, `npm start`, deploying to Render), `architecture.md`, `visual-design.md`, the record areas and `docs/spec.md`. New decisions 20 to 25; decisions 7, 12 and 17 are rewritten.
- **Planned, not built.** `docs/changes/multi-user/plan.md` has the four sections. **Files that change** splits the work into eight parts (backend platform, backend records, scripts and test harness, frontend sign-in and shell, frontend "who added it", search, the menu and themes, and docs), with each file in exactly one part, so different agents can build parts side by side. **Order of work** runs three phases, sign-in and the database, then search, then the menu, each ending with `npm run check` and a stop for a check by hand and a commit. **Risks** lists 15, each with its fix and how it's proved. Two of them are bugs the current code would hit on Postgres: the sample data sets its own ids, so Postgres's id sequences would stay at 1, and the dashboard groups months with SQLite's `strftime`. **Proof** lists the pytest, Vitest and Playwright tests and the checks by hand.
- **Decisions taken while planning (23 December 2026):**
  - Row level security is turned on by raw SQL in the migration, on Postgres only, as a second named exception to "no raw SQL" beside the SQLite PRAGMAs. architecture.md will name it.
  - Search ignoring case only for ASCII letters on SQLite, where Postgres also does it for letters like "Ö", is accepted. Nothing is built for it.
  - The Supabase project is brand new, so it signs tokens with published asymmetric keys; only where it puts the display name is left to check by hand.
  - New dependencies: `psycopg[binary]` and `pyjwt[crypto]` for the backend, `@supabase/auth-js` for the frontend. The plan makes the case for each.
- Next is phase 1 of the plan: sign-in and the database.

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
