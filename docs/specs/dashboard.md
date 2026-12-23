# Spec: Dashboard

Part of the [Accountable spec](../spec.md), which summarizes the product and lists where every ID and design decision lives.

## Requirements

The dashboard is the landing page at `/`: how sales are going at a glance. Its layout is in [Dashboard layout](visual-design.md#dashboard-layout).

- **DASH-1** Four headline figures, each with a short note:
  - Open pipeline, the total value of open deals: "N open deals".
  - Expected revenue (RULE-9): "N% of the open pipeline", or "No open deals".
  - Revenue won this month: "vs $X last month".
  - Win rate over the last 12 months, deals won ÷ (won + lost) as a percentage: "N won, M lost", or "No deals closed in 12 months" when nothing closed.
- **DASH-2** A line chart of revenue won by month and a bar chart of deals won by month, over the last 12 months (the first day of the month 11 months ago up to today), using `closed_at`. Months with nothing won show as zero. Hovering or focusing a point shows the month and its figure.
- **DASH-3** A sales funnel of the value reaching each stage (decision 3), New to Won, with each stage's value and the share of New's value that reached it. For each stage up to Negotiation, that's the open deals at that stage or later plus the deals won in the last 12 months; the Won row is the deals won in the last 12 months alone.
- **DASH-4** A pipeline visual: a block for each open stage, sized by its total value, with the value, count, share and expected revenue of each. Clicking a stage opens the Pipeline.
- **DASH-5** Recent activity: the 10 newest activities of any kind, each with its type icon, description, the contact or deal it belongs to (linked), who added it (WHO-1) and how long ago it happened ("2 hours ago").
- **DASH-6** Follow-ups, in two groups: Overdue and Next 7 days (RULE-13), each sorted by date, earliest first. Each shows the description, the contact or deal (linked), the due date and a "Done" checkbox. Overdue dates are marked in Raspberry.
- **DASH-7** Every figure on the dashboard comes from the database when the page opens, so a deal just won or a follow-up just logged shows straight away.
- **DASH-8** The two monthly charts each have a "View as table" control that shows the same figures as a table, for keyboard and screen reader users, and switches back with "View as chart". The funnel and the pipeline visual show every figure as text already.

## Design decisions

**3. What the funnel measures.** For each stage, the total value of the open deals at that stage or later, plus the deals won in the last 12 months. Lost deals are left out, because the app doesn't record how far they got.
