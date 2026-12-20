# Spec: Sample data and setup

Part of the [Accountable spec](../spec.md), which summarizes the product and lists where every ID and design decision lives.

## Requirements

### Sample data and reset

- **SEED-1** When the database file doesn't exist, the backend creates it and fills it with sample data before it starts serving, so every screen looks alive the first time.
- **SEED-2** The sample data is made-up and realistic, with no real companies:
  - 12 organizations across at least six industries (such as software, manufacturing, healthcare, retail, logistics, finance).
  - 40 contacts: 16 leads, 12 qualified and 12 customers. Every main contact of a won deal is a customer.
  - 40 deals: 6 New, 6 Qualified, 5 Proposal and 5 Negotiation, with close dates over the next four months and three or four late across at least two stages; 13 Won, with at least one in each of the last 12 months and at least three in the last 90 days; 5 Lost, with at least two in the last 90 days.
  - About 120 activities: about 85 user activities across every contact and most deals, with 4 to 6 follow-ups due today or in the next 7 days, 3 overdue and 5 done; the rest are the system entries the deals' history implies.
- **SEED-3** All sample dates are relative to the day the data is made, so it never looks stale. The data is the same every time for a given day (fixed random seed), so tests can rely on it.
- **SEED-4** `npm run seed` deletes all data and loads the sample data. It asks "This deletes all your data and loads the sample data. Type yes to continue." and does nothing unless the answer is `yes`; `npm run seed -- --yes` skips the question. It deletes rows in one transaction rather than the file, so it works while the app is running, on every platform; a refresh shows the new data.
- **SEED-5** `npm run seed -- --large` loads a large set for speed checks: about 50 organizations, 400 contacts, 1,000 deals (about 60% open) and 5,000 activities.

### Setup and running

- **RUN-1** `npm run dev` on a fresh copy, with only Node (24 or later) and uv installed, installs everything it needs the first time (npm packages, Python and Python packages), creates the database, starts the backend and the frontend, and prints the address to open: `http://localhost:5173`. Later runs skip what's already installed. It works the same on Mac, Linux and Windows. If Node is too old or uv is missing, it says so in plain words. It doesn't reload the backend when code changes; a developer restarts it.
- **RUN-2** After the first run, Accountable works without an internet connection. Fonts and icons are installed as packages and served by the app.
- **RUN-3** Ctrl+C in the terminal stops the backend and frontend together, leaving no process behind.
- **RUN-4** `npm test` runs the type checks and every unit and end-to-end test, stopping at the first failure. It needs nothing else running, can run alongside `npm run dev`, and never touches the user's database.
