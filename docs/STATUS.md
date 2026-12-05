# Status

## Where we are

The build is planned. No code has been written yet, so there is nothing to run.

## Done

- `docs/intent.md`: the MVP intent, refined through an interview. It now includes business rules (stage probabilities, closing and reopening deals, what deleting does to linked records, required fields), the sample data size, and quality bars for keyboard use, contrast, speed and empty states.
- `docs/spec.md`: requirements and design for the MVP, written from the intent and the brand skill. It covers the records, business rules, numbered requirements for each section, the API, the libraries, the visual design and a table tracing each success criterion to its requirements. The concerns raised while writing it were agreed and are recorded as design decisions at the top, along with the chosen look, "Midnight hero", which its visual design section describes in full.
- `docs/plan.md`: the build plan, with the files to write, nine phases of work, the risks with what to do about each, decisions where the spec is silent, and every unit and end-to-end test that proves the build. Every requirement ID in the spec is delivered by a phase and named by at least one test.
- `.nvmrc`: pins Node 24, installed with nvm.

## Next

- Node 24 is installed with nvm, and `.nvmrc` pins it. Run `nvm use` in the repo before any `npm` command, because nvm's default here is still Node 22.
- Build the MVP from `docs/plan.md`, following its order of work.
- Once the app exists, this file will say how to run it.

## Later

- The code is grouped by layer for now (`routers/`, `rules.py`, `schemas.py`, and `api/queries.ts` in the frontend), as the spec says. If new areas such as quotes and invoices make those shared files large, regroup the code by area, one module or folder per area. Not before.
