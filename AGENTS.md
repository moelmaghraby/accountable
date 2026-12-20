# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It summarizes the whole product as it stands today and indexes the area files in `docs/specs/`, one per product area, such as `docs/specs/deals.md`. Then read only the area files the current change touches. Together they're the spec, the authority on how Accountable behaves and looks.

- `docs/spec.md`: what Accountable is, its records, and an index of the areas, their IDs and the design decisions
- `docs/specs/`: the detail of each area, such as its records, rules, requirements and design decisions
- `docs/TECH_STACK.md`: the stack
- `docs/BRAND.md`: the look, for UI work
- `docs/STANDARDS.md`: coding standards, for any code you write
- `docs/STATUS.md`: what's done so far
- `docs/REVIEW.md`: how changes are reviewed

## Checks

Run `npm run check` when you finish a piece of work, and fix what it finds until it passes. It runs gitleaks, Prettier and ESLint for the frontend, ruff format and ruff check for the backend, tsc and ty, and `npm test` with at least 80% unit test coverage, and fails if any of them fails. `npm run check:quick` does the same without the end-to-end tests. `npm run format` fixes the formatting.

Don't weaken a rule to make a check pass (no disable comments, ignores, `any` or lowered thresholds). If a rule doesn't suit this project, ask first.

Axe only sees the states the end-to-end tests open, and can't see focus rings, which `e2e/keyboard.spec.ts` checks. When a change adds a screen state (empty, error, a mode) or a focusable control deep in a page, add it to those checks.

## Changes

Each change has its own folder, `docs/changes/<branch name>/`, named after its git branch. For example, the MVP was built on the `mvp` branch, so its folder is `docs/changes/mvp/`. The folder holds:

- `intent.md`: what the change is for and what it should achieve
- `plan.md`: how the change will be built

Read only the current change's folder, the one named after the branch you're on. The other folders are the history of finished changes: don't read them, because the spec already describes what they built.

When a change is finished, the spec describes the product with that change in it. Keep the spec files a change affects up to date in the same change: every area file it touches, and `docs/spec.md` whenever the summary or the index changes, such as a new area file, a moved or new ID, or a new design decision.

Update `docs/STATUS.md` when you finish a piece of work

## Stages

Each change goes through six stages on its branch:

- **Plan:** write `intent.md` in the change's folder, and settle anything unclear with the person.
- **Design:** update the area files in `docs/specs/` that the change touches, and `docs/spec.md` if its summary or index changes, so the spec describes the product with the change in it. That diff is the design.
- **Build:** write `plan.md` (Files that change, Order of work, Risks and Proof), then implement it in that order, with the tests in Proof. The person makes the commits. When a step needs the person, such as a commit, a check by hand or a decision, stop there and ask. Don't go past it and note it afterwards.
- **Test:** run `npm run check` until it passes, and check the intent's success criteria. Then ask the person to use the change by hand, as the Testing section of `docs/specs/architecture.md` asks, before Deploy.
- **Deploy:** in a fresh session, review the branch against `main` with `docs/REVIEW.md` and fix the Important findings. Then follow `docs/IMPROVE.md`, push to `fork`, fix anything CI finds, and merge into `main`.
- **Maintain:** use the app, and add ideas and bugs to `docs/STATUS.md`.
