# Spec: Sample data and setup

Part of the [Accountable spec](../spec.md), which summarizes the product and lists where every ID and design decision lives.

## Requirements

### Sample data and reset

- **SEED-1** When the database is new, with no tables yet, the backend creates the tables and fills them with sample data before it starts serving, so every screen looks alive the first time. The team's database on Supabase starts this way; data in a local SQLite file from before this change isn't moved to it. A database that already has its tables is never filled again, even when it's empty. The sample data has no one recorded as adding it (WHO-2).
- **SEED-2** The sample data is made-up and realistic, with no real companies:
  - 12 organizations across at least six industries (such as software, manufacturing, healthcare, retail, logistics, finance).
  - 40 contacts: 16 leads, 12 qualified and 12 customers. Every main contact of a won deal is a customer.
  - 40 deals: 6 New, 6 Qualified, 5 Proposal and 5 Negotiation, with close dates over the next four months and three or four late across at least two stages; 13 Won, with at least one in each of the last 12 months and at least three in the last 90 days; 5 Lost, with at least two in the last 90 days.
  - About 120 activities: about 85 user activities across every contact and most deals, with 4 to 6 follow-ups due today or in the next 7 days, 3 overdue and 5 done; the rest are the system entries the deals' history implies.
- **SEED-3** All sample dates are relative to the day the data is made, so it never looks stale. The data is the same every time for a given day (fixed random seed), so tests can rely on it.
- **SEED-4** `npm run seed` deletes the organizations, contacts, deals and activities in the database `npm run dev` uses, which is the team's shared database on Supabase, and loads the sample data. The people (decision 20) are kept. It names the database's host, never its password, and asks, for example, "This deletes all the data in the shared database at aws-0-eu-west-1.pooler.supabase.com, for everyone on the team, and loads the sample data. Type yes to continue." It does nothing unless the answer is `yes`; `npm run seed -- --yes` skips the question. `npm run seed -- --local` resets the local database that `npm run dev:local` uses instead (RUN-5), asking "This deletes all the data in data/accountable.db and loads the sample data. Type yes to continue." It deletes rows in one transaction, so it works while the app is running, on every platform; a refresh shows the new data.
- **SEED-5** `npm run seed -- --large` loads a large set for speed checks: about 50 organizations, 400 contacts, 1,000 deals (about 60% open) and 5,000 activities. It takes `--local` and `--yes` too.

### Setup and running

- **RUN-1** `npm run dev` on a fresh copy, with only Node (24 or later) and uv installed and a `.env` file holding `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, installs everything it needs the first time (npm packages, Python and Python packages), runs the migrations, starts the backend and the frontend, and prints the address to open: `http://localhost:5173`, which opens on the sign-in screen. Later runs skip what's already installed. It works the same on Mac, Linux and Windows. `.env.example` lists the three settings with no values, and git ignores `.env`. If Node is too old, uv is missing, or `.env` or one of its settings is missing, it says so in plain words, naming the missing settings, and mentions `npm run dev:local` (RUN-5). It doesn't reload the backend when code changes; a developer restarts it.
- **RUN-2** Accountable needs an internet connection to reach Supabase, for signing in and for the data. Without one, the sign-in screen says it can't reach the sign-in service (AUTH-2), and a page that can't load its data shows its load error (APP-3). Fonts and icons are installed as packages and served by the app, so they never need a connection. `npm run dev:local` and `npm test` need no connection after the first install.
- **RUN-3** Ctrl+C in the terminal stops the backend and frontend together, leaving no process behind.
- **RUN-4** `npm test` runs the type checks and every unit and end-to-end test, stopping at the first failure. It needs nothing else running and can run alongside `npm run dev` or `npm run dev:local`. It never touches Supabase or any database but its own, makes no request outside the computer, and gives the same results with or without `.env`, so CI needs no secrets.
- **RUN-5** `npm run dev:local` runs the app as `npm run dev` does, but on a local SQLite file, `data/accountable.db`, with a stand-in for Supabase Auth in place of the real one (decision 22). It needs no `.env` and no internet connection. The sign-in screen shows a note: "Local copy. Sign in as sam@example.com or maria@example.com with the password local-only." Sam Lee and Maria Lopez are made-up people that exist only in the stand-in. This is how the end-to-end tests and the `ui-check` agent sign in, so neither uses anyone's real password or touches Supabase.
- **RUN-6** `npm run build` builds the frontend, and `npm start` then runs the app the way Render runs it (DEPLOY-1): one process, with FastAPI serving the built frontend and the API on one port, `PORT` (8000 by default), running the migrations as it starts, against the database and Supabase settings in `.env`. Open `http://localhost:8000` and sign in.

### Deploying

- **DEPLOY-1** Accountable runs on Render's free plan as one web service, described in `render.yaml` at the repo root. Render builds the frontend and installs the backend, then starts it as RUN-6 does: the migrations run as it starts, and FastAPI serves the built frontend and the API. It answers over HTTPS at its `onrender.com` address. Render checks it through `GET /api/health`.
- **DEPLOY-2** `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` are entered in Render's dashboard, never written in `render.yaml` or anywhere in the repo. `render.yaml` names them without values, along with `TZ`, the team's time zone (decision 7). The stand-in sign-in (RUN-5) can't be turned on there.
- **DEPLOY-3** On the free plan, Render puts the service to sleep after 15 minutes with no visits. The first visit after that waits while it wakes, which can take about a minute.
