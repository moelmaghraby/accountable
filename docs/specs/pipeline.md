# Spec: Pipeline

Part of the [Accountable spec](../spec.md), which summarizes the product and lists where every ID and design decision lives.

## Business rules

| ID | Rule |
|---|---|
| RULE-14 | Board order is `board_position`, then `id`. A new deal goes to the top of its column, and so does a deal whose stage changes through the form or its page. A deal moved on the board goes exactly where it was dropped, and the other cards in the old and new columns close up or make room. In Won and Lost, positions count only the cards the board shows (closed in the last 90 days); older cards are numbered after them, in their order. Positions are saved in the same transaction as the stage change. |

## Requirements

- **PIPE-1** The board has six columns in order: New, Qualified, Proposal, Negotiation, Won, Lost. Open columns show every open deal at that stage. Won and Lost show the deals whose `closed_at` is in the last 90 days, with a line at the bottom: "Deals closed more than 90 days ago are in Deals", linking to the Deals table filtered to that stage (DEAL-5).
- **PIPE-2** Above the board: the number of open deals, their total value and their expected revenue. Each column heading shows its stage name, the number of cards, its total value and its expected revenue. All of these update as soon as a card moves, before the save finishes.
- **PIPE-3** A card shows the deal name, organization, value, probability, close date and the main contact's name. A late card shows a "Late" badge. Clicking the card opens the deal's page.
- **PIPE-4** Dragging a card to another column changes its stage (RULE-2 to RULE-6); dragging it within a column changes its place. A drag starts after the pointer moves 5px, so a click still opens the deal. A card can be dropped at any point in a column, including an empty one, and a gap shows where it will land. After the drop, the card stays exactly there, including after a refresh (RULE-14). If the save fails, the card goes back and a message says so: "Couldn't move Acme renewal. Try again."
- **PIPE-5** Each column has a "+" button in its heading, labelled "Add deal to Proposal" and so on, that opens the new deal form with that stage chosen. The new card appears at the top of the column.
- **PIPE-6** Moving with the keyboard: focus a card, press Space to pick it up, use the arrow keys to move it between and within columns, Space to drop and Escape to cancel. A screen reader hears each step ("Picked up Acme renewal. Over Proposal, position 2 of 5."). Each card also has a "Move to" menu listing the other five stages, for anyone who prefers not to drag; choosing one moves the card to the top of that column.

## Design decisions

**11. Board positions count visible cards.** Won and Lost show only the last 90 days, so a position on screen isn't a position in the table. Moves count only the cards shown and renumber whole columns in one transaction, rather than using fractional positions, which drift and need cleaning up.
