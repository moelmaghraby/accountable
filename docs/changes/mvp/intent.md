# Intent: the Accountable MVP

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Proposed outcome

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. This first version, the MVP, is a complete sales CRM for one person, running on their own computer. Think of it as a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

### Five sections

- **Dashboard**, the landing page: how sales are going at a glance. Deals won and revenue won month by month over the last 12 months (up to and including this month), the open pipeline and its expected revenue (each deal's value times its probability of close), a sales funnel showing how much value reaches each stage, recent activity, and the follow-ups that are overdue or due in the next 7 days. It should be visually stunning, with at least a line chart, a bar chart and a visual of the pipeline. Which figures each one shows, and how, is the designer's call.
- **Organizations**: the companies we do business with. Open one to see its contacts and deals.
- **Contacts**: the people we deal with, including leads and customers, with a filter by status. Open one to see their organization and a timeline of everything that has happened with them.
- **Deals**: the potential sales, with each one's stage, value and close date. Open one to see its details and its timeline. A deal still open after its expected close date stands out, in the table and on its pipeline card.
- **Pipeline**: the deals as cards on a board, one column per stage. Drag a card to another column to change the deal's stage, or within a column to change its place; a card can be dropped anywhere in a column, and it stays where it was dropped. A new deal can be added straight into a column, at that stage. The board shows the total value and expected revenue of the deals still open, each column shows its own, and the figures change as soon as a card moves. Won and Lost are full columns like the others, but show only deals closed in the last 90 days so they don't grow forever; older closed deals are still in the Deals table.

Every table has a search box, columns you can sort by clicking their headings, a way to add a new record, and edit and delete on each row. That's how we add a new deal, a new lead or a new customer. Deleting asks first, and says what will happen to the records linked to the one being deleted.

From any contact or deal you can log an activity (a note, call or email) and give it a follow-up date. A follow-up shows on the dashboard as a task until it's marked done. Activities can be edited and deleted too. When a deal moves to another stage, including Won or Lost, an entry such as "Moved from Proposal to Negotiation" appears in its timeline and in the dashboard's recent activity by itself.

### Four kinds of record

- **Organization**: a company we do business with. Name, website, industry and notes. An organization has many contacts and many deals.
- **Contact**: a person we deal with. Name, email, phone, job title, the organization they belong to, and a status (lead, qualified or customer). A lead is a contact with the lead status, so there's no separate list of leads.
- **Deal**: a potential sale. Name, the organization and the main contact it is with, its stage (New, Qualified, Proposal, Negotiation, Won or Lost), its value in US dollars, its probability of close, and its expected or actual close date. Each stage has a usual probability of close, and a deal takes its new stage's probability when it moves; a probability set by hand is kept until the stage changes.
- **Activity**: something that happened, or needs to happen, with a contact or deal. Type (note, call or email), the contact or deal it relates to, a description and when it happened, and optionally a follow-up date and whether it's done.

### Business rules

- **Usual probability of close by stage**: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%.
- **Closing a deal**: moving a deal to Won or Lost sets its close date to today, as the actual close date. It can be edited afterwards.
- **Reopening a deal**: a Won or Lost deal can be moved back to any open stage, like any other card. It takes that stage's probability and its timeline records the move.
- **Winning a deal makes a customer**: when a deal moves to Won, its main contact's status becomes customer if it wasn't already, and the contact's timeline records the change (for example "Status changed from Qualified to Customer"). Reopening the deal doesn't change the status back.
- **Late deals**: a deal is late when it is still open (not Won or Lost) and its expected close date is before today.
- **Timelines**: an activity logged on a deal also shows in the timeline of that deal's main contact, so a contact's page tells the whole story. Timelines are newest first.
- **Required fields**: an organization needs a name; a contact needs a name and a status (lead by default); a deal needs a name, a stage and a value. Everything else is optional, including a contact's organization and a deal's organization and main contact. An email address or website, if given, must look like one.
- **Deleting an organization** keeps its contacts and deals; they stay, no longer linked to any organization.
- **Deleting a contact** deletes its activities. Deals where they were the main contact are kept, with no main contact.
- **Deleting a deal** deletes its activities.
- The confirm dialog for any delete says what will happen to the linked records, with counts.

### Sample data

Accountable comes with realistic sample data, so every screen looks alive the first time it starts: about 12 organizations across several industries, 40 contacts at every status, 40 deals at every stage (including deals won and lost over the past 12 months, deals expected to close in the months ahead and a few running late), and about 120 activities, with some follow-ups due in the next few days and some overdue. Dates are relative to the day the data is created, so it never looks stale.

### Look and feel

The look follows Accountable's brand guidelines in `docs/BRAND.md`, which take priority over any general design guidance. The MVP is light mode, designed for a laptop or desktop screen. Text meets WCAG AA contrast. Every screen still looks good, and says what to do next, when its list is empty.

## Affected users and systems

- One salesperson, using Accountable on their own computer every day. The rest of the sales team joins later.
- No other systems are involved yet.

## Constraints

- The technology in `docs/TECH_STACK.md`.
- It runs locally with one documented command, `npm run dev`, that works on Mac, Linux and Windows. The only things assumed to be installed are Node and uv; the first time it runs, the command installs everything else itself, with no separate setup step. After that first run it needs no internet connection, so fonts and other assets are served locally rather than from the web.
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before.
- One documented command resets the data to the sample data, to start again from scratch.
- It stays quick with about 1,000 deals and 5,000 activities: tables, the board and the dashboard don't slow down noticeably.
- Every action, including moving a deal to another stage or place on the board, can be done with the keyboard alone, with visible focus.
- Not in the MVP: sign-in, user accounts or several users; a dark mode or a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages or their usual probabilities; importing or exporting data; reasons for losing a deal.

## Success criteria

1. Someone non-technical, with Node and uv installed, can start Accountable with the one documented command on a fresh copy of the project, open it in a browser and land on the dashboard, with sample data on every screen.
2. Organizations, contacts (leads, qualified contacts and customers) and deals can each be added, found by searching, sorted, edited and deleted from their tables, and every change is still there after a refresh and after a restart. Required fields are enforced. Deleting asks first and does what the business rules say to the linked records. The reset command brings back the sample data.
3. Contacts can be filtered by status, and each record's page shows the records it's linked to.
4. Dragging a deal to another column on the pipeline changes its stage and its probability of close, and the deals list shows both. A card dropped anywhere in a column, including higher or lower in its own column, stays there after a refresh. The board's and the columns' totals and expected revenue change as soon as the card moves. A deal added in a column starts at that stage, and late deals stand out. Moving a deal to Won sets its close date to today and makes its main contact a customer; a closed deal can be moved back to an open stage.
5. An activity or follow-up logged on a contact or deal appears in its timeline, newest first, and one logged on a deal also appears on its main contact's timeline. So does an entry for each change of stage. Follow-ups show on the dashboard as overdue, or upcoming if due in the next 7 days, until they're marked done.
6. The dashboard's figures match the data, and they reflect a deal marked won or a new follow-up.
7. Every screen is sharp, modern and professional, follows the brand, meets WCAG AA contrast and has a helpful empty state. The dashboard is visually stunning, with a line chart, a bar chart and a visual of the pipeline.
8. Every action, including moving deals on the board, works with the keyboard alone.
9. With about 1,000 deals and 5,000 activities loaded, the tables, board and dashboard still feel quick.
10. Before it's called done, someone has used it end to end in a real browser, the way a salesperson would: every section and every action above, each screen checked by eye, with no errors in the browser's console. Passing tests is necessary, but it isn't enough.

## Open questions

- Sign-in, several people sharing the same data, and a record of who did what are for a later intent.
- Making Accountable available to people beyond the computer it runs on is for later too.
