# Spec: Across the app

Part of the [Accountable spec](../spec.md), which summarizes the product and lists where every ID and design decision lives.

## Business rules

| ID | Rule |
|---|---|
| RULE-15 | Money is stored in whole cents and shown in US dollars, always with the currency: `$12,500` in tables and cards, `$1.2M` on chart axes. Cents show only when a value has them. Forms take dollars, with cents if typed. |

## Requirements

### Everywhere

- **APP-1** The top bar shows the Accountable name and links to the five sections in this order: Dashboard, Pipeline, Deals, Contacts, Organizations. The current section is marked. At the right is the mode button (MODE-1).
- **APP-2** Each section and each record has its own address, so refresh, back and forward work, and a record's link can be opened in a new tab: `/`, `/pipeline`, `/deals`, `/deals/:id`, `/contacts`, `/contacts/:id`, `/organizations`, `/organizations/:id`. An unknown address or a deleted record shows a "Not found" page with a link to the dashboard.
- **APP-3** Every change is saved to the database as soon as it's made, and is still there after a refresh and after a restart. A short message confirms each save or delete made through a form or dialog ("Deal saved", "Contact deleted"); a move on the board confirms itself by the card moving. If a save fails, the message says so and the screen shows the data as it was. A failed refresh doesn't replace a page that has already loaded; a page shows a load error, with Try again, only when it has nothing to show.
- **APP-4** The browser console shows no errors or warnings during normal use.

### Light and dark mode

- **MODE-1** The top bar, on every page including "Not found", has a mode button at the right. In light mode it reads "Dark mode" with a moon icon; in dark mode it reads "Light mode" with a sun icon. Pressing it, by click or keyboard, switches the whole app at once, without a reload, keeping what's on screen (search, sort, page, scroll position) and leaving focus on the button.
- **MODE-2** Light mode is the default. The choice is kept in this browser, in `localStorage` under `accountable-mode` (`light` or `dark`), not in the database, so another browser starts in light mode. The saved mode is applied before the page first draws, so a dark page never flashes light on load or refresh. A missing or unknown value means light. If the browser can't store the choice, the button still switches the mode for the visit. The device's own dark mode setting is ignored (decision 17).
- **MODE-3** Everything follows the mode: every section and record page, the top bar, tables, the board, forms, dialogs, menus, pickers, charts and their tooltips, save and error messages, empty states and the "Not found" page. The browser's own controls (date inputs, scrollbars) follow it too, through `color-scheme`.
- **MODE-4** Light mode looks exactly as it did before dark mode was added, apart from the mode button and the focus ring inside solid fills (decision 19). Dark mode meets the same contrast rules (A11Y-3) and keeps every color in tokens ([Color](visual-design.md#color)).

### Tables (Organizations, Contacts, Deals)

- **TABLE-1** Each table has a search box above it. Typing filters the rows straight away, without pressing Enter, ignoring case and matching any part of the searched columns listed below.
- **TABLE-2** Clicking a column heading sorts by that column, clicking again reverses it, and the heading shows the direction. Text sorts A to Z ignoring case, money and dates sort by value, stage and status sort in pipeline order, and empty values go last in both directions.
- **TABLE-3** Each table has a "New organization", "New contact" or "New deal" button that opens the form.
- **TABLE-4** Each row has Edit and Delete actions, in a row menu that opens with a click or the keyboard. Clicking the row's name opens the record's page. Deleting from a row stays on the table.
- **TABLE-5** Rows are paged, 25 to a page by default, with a choice of 25, 50 or 100, and the count is shown: "Showing 1–25 of 412". Search and sort cover every row, not just the page.
- **TABLE-6** The search, sort, page, page size and filters are kept in the address, so refresh and back keep them.

| Table | Columns, in order | Searched | Default sort |
|---|---|---|---|
| Organizations | Name, Industry, Website, Contacts (count), Open deals (count), Open value | Name, industry, website | Name, A to Z |
| Contacts | Name, Status, Job title, Organization, Email, Phone | Name, email, phone, job title, organization name | Name, A to Z |
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Close date | Name, organization name, main contact name | Close date, soonest first |

### Deleting

- **DEL-1** Delete always asks in a dialog that names the record and says, with counts, what happens to linked records. Cancel is focused first. Examples:
  - Organization: "Delete Northwind Traders? Its 4 contacts and 3 deals will be kept, no longer linked to an organization."
  - Contact: "Delete Maria Lopez? This contact's 6 activities will be deleted. The 2 deals where they're the main contact will be kept, with no main contact."
  - Deal: "Delete Acme renewal? Its 9 activities, including stage changes, will be deleted."
  - Activity: "Delete this call from 3 Dec 2026?"
  - Parts with a count of zero are left out. If the counts can't be loaded, the dialog says so, offers Try again and won't delete.
- **DEL-2** After deleting from a record's own page, the app goes to that section's table.

### Forms

- **FORM-1** Add and edit open in a dialog over the current screen, titled "New deal", "Edit deal" and so on. Focus goes to the first field. Enter in a single-line field saves; Escape or Cancel closes without saving, asking "Discard your changes?" first if anything was changed. Editing sends only the fields that changed.
- **FORM-2** Required fields are marked "Required" in their label. Errors show under the field when it's left or when Save is pressed, in plain words. The backend checks the same rules with the same messages, and its errors show under the same fields, with focus moved to the first one.

  | Field | Message |
  | -------------------------------- | ----------------------------------------------------- |
  | Any required name | Enter a name |
  | Email | Enter an email address like name@company.com |
  | Website | Enter a web address like company.com |
  | Value | Enter a value of $0 or more |
  | Probability | Enter a probability from 0 to 100 |
  | Stage | Choose a stage |
  | Status | Choose a status |
  | Close date of a Won or Lost deal | Enter the close date |
  | Activity description | Enter a description |
  | Activity time | Enter when it happened |
  | Text over its length | Use 200 characters or fewer (with that field's limit) |

  An email is something, `@`, something, a dot, something, with no spaces. A website is an optional `http://` or `https://`, one or more dotted labels, a top-level part of two letters or more, and an optional path. Both ignore case.
- **FORM-3** Links to other records (organization, main contact) use a searchable picker that works with the keyboard, with a "None" option.
- **FORM-4** Money fields take dollars, with or without commas, and show the `$` sign inside the field. Probability takes 0 to 100 with a `%` sign. Dates use the browser's own date inputs, and "when it happened" its date-and-time input.

### Empty states

- **EMPTY-1** Every list, table, board column, timeline and dashboard panel has an empty state that says what's missing and what to do next, with a button where one makes sense. A search with no matches says so and offers to clear the search. Examples:
  - Deals table: "No deals yet. Add your first deal to start your pipeline." [New deal]
  - Search: "No contacts match "smth"." [Clear search]
  - Pipeline column: "No deals in Proposal." [+ Add deal]
  - Won column: "No deals won in the last 90 days."
  - Timeline: "Nothing logged yet. Log a call, email or note to keep track." [Log activity]
  - Follow-ups: "No follow-ups due. You're up to date."
  - Charts: "No deals won in the last 12 months." with the empty axes still drawn.

### Keyboard and accessibility

- **A11Y-1** Every action, including moving a deal to another stage or place on the board, can be done with the keyboard alone, in a sensible tab order. Focus is always visible (see [Focus](visual-design.md#focus)).
- **A11Y-2** Dialogs keep focus inside while open and return it to the button that opened them when they close.
- **A11Y-3** All text meets WCAG AA, in both modes: 4.5:1 for normal text, 3:1 for large text, icons and chart marks. Status, stage and late information never rely on color alone; each has a text label.
- **A11Y-4** The page has one `h1` per screen, landmarks for the top bar and main content, labels on every field and icon button, and a "Skip to content" link as the first thing focused.

### Speed

- **PERF-1** With the large data set (SEED-5) on a typical laptop: each section opens in under 1 second, searching and sorting a table respond in under 100 ms per keystroke or click, a card dropped on the board settles at once with the totals updated, and the dashboard's figures load in under 500 ms.

## Design decisions

**6. Tables page their rows.** To stay quick with 1,000 deals, tables show 25 rows a page, with a choice of 25, 50 or 100, rather than one long scrolling list. Searching and sorting still cover every row.

**12. No server-side search, sort or paging yet.** The full lists are small enough to search, sort and page in the browser, and the screens don't change if this moves to the server later.

**17. The mode is kept in the browser.** Accountable has one user on one computer, so `localStorage` is enough, needs no backend change and can be read before the page draws, so dark mode never flashes light. A choice saved in the database would follow the user to another browser, but it would need a new route and migration, and the page would draw before the choice arrived. The device's own dark mode setting isn't followed in this change, so light stays the default until the user picks dark.
