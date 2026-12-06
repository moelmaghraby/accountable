# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It describes the whole product as it stands today, and it's the authority on how Accountable behaves and looks.

- `docs/spec.md`: what Accountable is and how it works, today
- `docs/TECH_STACK.md`: the stack
- `docs/BRAND.md`: the look, for UI work
- `docs/STANDARDS.md`: coding standards, for any code you write
- `docs/STATUS.md`: what's done so far
- `docs/REVIEW.md`: how changes are reviewed

## Changes

Each change has its own folder, `docs/changes/<branch name>/`, named after its git branch. For example, the MVP was built on the `mvp` branch, so its folder is `docs/changes/mvp/`. The folder holds:

- `intent.md`: what the change is for and what it should achieve
- `plan.md`: how the change will be built

Read only the current change's folder, the one named after the branch you're on. The other folders are the history of finished changes: don't read them, because `docs/spec.md` already describes what they built.

When a change is finished, `docs/spec.md` describes the product with that change in it, updated in the same branch.

Update `docs/STATUS.md` when you finish a piece of work
