# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings (in `docs/STATUS.md`), what the person corrected (in the conversation, and in any commits they made on top), and what the checks, hooks and CI caught. Compare them with the Seen once list below.
2. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. Prove a new check works: put the mistake back, see the check fail, then take the mistake out again.
3. Remove anything out of date.
4. Run `npm run check` until it passes.
5. Update the Seen once list: take off what you acted on or what no longer applies, and add this change's mistakes that happened only once.
6. Improve this file, so that the next round makes a better change. Keep this as the last step.

## Seen once

- Code that only its tests used (`readSavedMode`, dark-mode). If it happens again, suggest a line for docs/STANDARDS.md, or a check for unused exports that ignores test files.
