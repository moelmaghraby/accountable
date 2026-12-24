# Spec: Across the app

Part of the [Accountable spec](../spec.md), which summarizes the product and lists where every ID and design decision lives.

## Business rules

| ID | Rule |
|---|---|
| RULE-15 | Money is stored in whole cents and shown in US dollars, always with the currency: `$12,500` in tables and cards, `$1.2M` on chart axes. Cents show only when a value has them. Forms take dollars, with cents if typed. |

## Requirements

### Everywhere

- **APP-1** The top bar, on every page including "Not found", shows the Accountable name and links to the five sections in this order: Dashboard, Pipeline, Deals, Contacts, Organizations. The current section is marked. At the right are the search box (SEARCH-1) and the menu button (MENU-1). The sign-in screen has no top bar (AUTH-2).
- **APP-2** Each section and each record has its own address, so refresh, back and forward work, and a record's link can be opened in a new tab or sent to someone on the team: `/`, `/pipeline`, `/deals`, `/deals/:id`, `/contacts`, `/contacts/:id`, `/organizations`, `/organizations/:id`. An unknown address or a deleted record shows a "Not found" page with a link to the dashboard. Signed out, every address shows the sign-in screen first (AUTH-1).
- **APP-3** Every change is saved to the database as soon as it's made, and is still there after a refresh and after a restart. A short message confirms each save or delete made through a form or dialog ("Deal saved", "Contact deleted"); a move on the board confirms itself by the card moving. If a save fails, the message says so and the screen shows the data as it was. A failed refresh doesn't replace a page that has already loaded; a page shows a load error, with Try again, only when it has nothing to show.
- **APP-4** The browser console shows no errors or warnings during normal use.
- **APP-5** Everyone on the team works on the same organizations, contacts, deals and activities. A change one person makes shows for the others the next time their page loads its data, such as when they open a page or refresh; nothing updates live. Each save changes only the fields it sends (FORM-1), so when two people change the same record, the later save wins for any field both changed, and the other fields keep both changes.

### Search

- **SEARCH-1** The top bar has a search box with a magnifier icon and the placeholder "Search", labelled "Search organizations, contacts and deals" for screen readers. It finds any organization, contact or deal by its name, from any page.
- **SEARCH-2** As you type, a list opens under the box with the matches in up to three groups, in this order: Organizations, Contacts and Deals, each headed with its name and showing up to five matches. A group with no matches is left out. Each match shows its name, with the typed part in bold, and one line of detail: an organization's industry, a contact's organization (or job title when there's none), a deal's stage and value ("Proposal · $12,500"). In each group, names that start with the typed text come first, then the others, each A to Z ignoring case. While the first answer is on its way the list says "Searching…". With no matches it says: No organizations, contacts or deals match "smth". If the search fails it says "Couldn't search. Try again."
- **SEARCH-3** The search runs on the backend (decision 12). It matches any part of a name, and names only, ignoring case, and gives the same matches on SQLite and Postgres. Spaces at the start and end are ignored, `%` and `_` match themselves, and an empty box closes the list without searching. The list updates once typing pauses for 150 ms, and an answer to older text never replaces the answer to newer text.
- **SEARCH-4** The first match is highlighted when the list opens. The up and down arrows move through the matches, across the groups; Enter, or a click, opens the highlighted record's page, then clears the box and closes the list. Escape closes the list, and a second Escape clears the box. Tabbing away closes the list. Screen readers hear the box as a combobox, the group names and the number of matches.

### The menu

- **MENU-1** At the right of the top bar, a round button shows the signed-in person's initials ([Sign-in and people](people.md#record)), labelled "Account menu for Maria Lopez" for screen readers. A click or Enter opens a menu with, in order: the person's name and, below it, their email (just the email when they have no display name); Theme, with Light, Dark and System, the current choice ticked (MODE-1); and Sign out (MENU-2). The arrow keys move through it, Enter or Space chooses, and Escape closes it, with focus back on the button.
- **MENU-2** Sign out signs the person out straight away, without asking (AUTH-4).

### Light, dark and system themes

- **MODE-1** The theme is chosen in the menu (MENU-1): Light, Dark or System. Choosing one switches the whole app at once, without a reload, keeping what's on screen (search, sort, page, scroll position). The menu closes and focus goes back to the menu button. System uses light or dark to match the device's own setting (MODE-5).
- **MODE-2** System is the theme until the person picks Light or Dark. The choice is kept in this browser, in `localStorage` under `accountable-mode` (`light`, `dark` or `system`), not in the database, so it belongs to the browser rather than the person, and another browser starts on System (decision 17). A browser that saved `light` or `dark` before the menu existed keeps it. The theme, System included, is applied before the page first draws, so a dark page never flashes light on load or refresh, the sign-in screen included. A missing or unknown value means System. If the browser can't store the choice, it still applies for the visit.
- **MODE-3** Everything follows the theme: the sign-in screen, every section and record page, the top bar, the search list, the menu, tables, the board, forms, dialogs, menus, pickers, charts and their tooltips, save and error messages, empty states and the "Not found" page. The browser's own controls (date inputs, scrollbars) follow it too, through `color-scheme`.
- **MODE-4** Light mode looks exactly as it did before dark mode was added, apart from the right of the top bar (the search box and menu button in place of the mode button) and the focus ring inside solid fills (decision 19). Dark mode meets the same contrast rules (A11Y-3) and keeps every color in tokens ([Color](visual-design.md#color)).
- **MODE-5** On System, the app follows the device's setting as it changes, at once and without a reload, such as when the device turns dark in the evening.

### Tables (Organizations, Contacts, Deals)

- **TABLE-1** Each table has a search box above it, separate from the top bar's search (SEARCH-1). Typing filters the rows straight away, without pressing Enter, ignoring case and matching any part of the searched columns listed below.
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
- **A11Y-4** The page has one `h1` per screen, landmarks for the top bar, the search and main content, labels on every field and icon button, and a "Skip to content" link as the first thing focused.

### Speed

- **PERF-1** With the large data set (SEED-5) on a typical laptop: each section opens in under 1 second, searching and sorting a table respond in under 100 ms per keystroke or click, a card dropped on the board settles at once with the totals updated, the dashboard's figures load in under 500 ms, and the top bar's matches show within 300 ms of a pause in typing.

## Design decisions

**6. Tables page their rows.** To stay quick with 1,000 deals, tables show 25 rows a page, with a choice of 25, 50 or 100, rather than one long scrolling list. Searching and sorting still cover every row.

**12. Tables search in the browser; the top bar searches on the backend.** The full lists are small enough to search, sort and page in the browser, so the tables still do, and the screens don't change if this moves to the server later. The top bar's search looks through three kinds of record from any page. Doing that in the browser would mean loading every list on every page, so it asks the backend, which sends back a few names. It matches names only, so it's quick and its matches are easy to read.

**17. The theme is kept in the browser.** `localStorage` needs no backend change and can be read before the page draws, so dark mode never flashes light, and the sign-in screen can use it before anyone has signed in. A choice saved against the person in the database would follow them to another browser, but it would need a new route and migration, and the page would draw before the choice arrived. Two people sharing one browser share its theme, which is rare enough to accept. System is the default, so a new browser matches the device until the person picks a theme.
