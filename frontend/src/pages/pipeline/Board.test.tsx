import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { afterEach, beforeEach, vi } from "vitest";
import type { MoveResult, Pipeline } from "../../api/types";
import { applyMove } from "../../lib/rules";
import type { Stage } from "../../lib/stages";
import { deal, pipeline } from "../../test/factories";
import { jsonResponse, mockFetch, renderWithProviders } from "../../test/render";
import { PipelinePage } from "./PipelinePage";

const clinic = deal("new", { name: "Clinic rollout" });
const fleet = deal("new", { name: "Fleet upgrade" });
const renewal = deal("qualified", { name: "Annual renewal" });
const pilot = deal("qualified", { name: "Pilot project" });
const cards = [clinic, fleet, renewal, pilot];

interface MoveBody {
  stage: Stage;
  position: number;
}

/** A server whose board changes with each saved move, unless `failMoves` is set. */
function renderBoard({ failMoves = false } = {}) {
  let board: Pipeline = pipeline(cards);
  const moves: Array<{ path: string; body: MoveBody }> = [];
  const handlers: Parameters<typeof mockFetch>[0] = { "GET /pipeline": () => board };
  for (const card of cards) {
    handlers[`POST /deals/${card.id}/move`] = (body) => {
      const { stage, position } = body as MoveBody;
      moves.push({ path: `/deals/${card.id}/move`, body: { stage, position } });
      if (failMoves) return jsonResponse(500, { detail: "Server error" });
      board = applyMove(board, card.id, stage, position);
      const result: MoveResult = { deal: card, totals: board.totals, columns: board.columns };
      return result;
    };
  }
  mockFetch(handlers);
  renderWithProviders(
    <>
      <PipelinePage />
      <Toaster />
    </>,
  );
  return moves;
}

function column(label: string) {
  return screen.getByRole("region", { name: new RegExp(`^${label}`) });
}

/** The names on a column's cards, top to bottom. */
function cardNames(label: string) {
  return within(column(label))
    .queryAllByRole("listitem")
    .map((item) => cards.find((card) => item.textContent?.includes(card.name))?.name);
}

async function moveWithMenu(name: string, stage: string) {
  await userEvent.click(
    await screen.findByRole("button", { name: `Move ${name} to another stage` }),
  );
  await userEvent.click(await screen.findByRole("menuitem", { name: stage }));
}

test("clicking a card opens its deal", async () => {
  renderBoard();
  await userEvent.click(await screen.findByRole("link", { name: /Pilot project/ }));
  expect(screen.getByTestId("location")).toHaveTextContent(`/deals/${pilot.id}`);
});

describe("the Move to menu", () => {
  test("moves the card to the top of the chosen column and focuses it there", async () => {
    const moves = renderBoard();
    await moveWithMenu("Pilot project", "New");
    await waitFor(() =>
      expect(cardNames("New")).toEqual(["Pilot project", "Clinic rollout", "Fleet upgrade"]),
    );
    expect(cardNames("Qualified")).toEqual(["Annual renewal"]);
    expect(moves).toEqual([
      { path: `/deals/${pilot.id}/move`, body: { stage: "new", position: 0 } },
    ]);
    await waitFor(() =>
      expect(document.activeElement).toBe(
        within(column("New")).getByRole("link", { name: /Pilot project/ }),
      ),
    );
    expect(screen.getByText("Pilot project moved to the top of New.")).toBeInTheDocument();
  });

  test("a failed move puts the card back and says so", async () => {
    renderBoard({ failMoves: true });
    await moveWithMenu("Pilot project", "Won");
    expect(await screen.findByText("Couldn't move Pilot project. Try again.")).toBeInTheDocument();
    expect(cardNames("Qualified")).toEqual(["Annual renewal", "Pilot project"]);
    expect(cardNames("Won")).toEqual([]);
  });
});

/*
 * jsdom has no layout, so dnd-kit would measure every card and column at 0,0. This lays the
 * board out as six 300px columns of 80px cards, read from the DOM's current order.
 */
const COLUMN_WIDTH = 300;
const CARD_HEIGHT = 80;
const FIRST_CARD_TOP = 100;

function box(left: number, top: number, width: number, height: number): DOMRect {
  return {
    left,
    top,
    width,
    height,
    x: left,
    y: top,
    right: left + width,
    bottom: top + height,
    toJSON: () => ({}),
  };
}

const COLUMNS = "section[aria-labelledby^='column-heading']";

function layoutOf(element: Element): DOMRect {
  // dnd-kit places the lifted copy of the card with inline styles.
  const lifted = element.closest<HTMLElement>("[style*='position: fixed']");
  if (lifted) {
    const { left, top, width, height } = lifted.style;
    return box(parseFloat(left), parseFloat(top), parseFloat(width), parseFloat(height));
  }
  const section = element.closest(COLUMNS);
  if (!section) return box(0, 0, 0, 0);
  const left = [...document.querySelectorAll(COLUMNS)].indexOf(section) * COLUMN_WIDTH;
  const card = element.closest("li[data-deal-id]");
  if (!card) return box(left, 0, COLUMN_WIDTH - 20, 1000);
  const index = [...section.querySelectorAll("li[data-deal-id]")].indexOf(card);
  return box(left + 10, FIRST_CARD_TOP + index * CARD_HEIGHT, COLUMN_WIDTH - 40, CARD_HEIGHT - 10);
}

function measureWithBoardLayout() {
  beforeEach(() => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (
      this: Element,
    ) {
      return layoutOf(this);
    });
  });
  afterEach(() => vi.restoreAllMocks());
}

describe("moving a card with the keyboard", () => {
  measureWithBoardLayout();

  async function pickUp(name: string) {
    const link = await screen.findByRole("link", { name: new RegExp(name) });
    link.focus();
    await userEvent.keyboard("[Space]");
    expect(await screen.findByText(`Picked up ${name}.`)).toBeInTheDocument();
  }

  async function press(key: string) {
    await userEvent.keyboard(`[${key}]`);
  }

  test("left moves the card next to the nearest card in the previous column", async () => {
    const moves = renderBoard();
    await pickUp("Pilot project");
    await press("ArrowLeft");
    expect(
      await screen.findByText("Pilot project is over New, position 2 of 3."),
    ).toBeInTheDocument();
    await press("Space");
    expect(
      await screen.findByText("Pilot project was dropped in New, position 2 of 3."),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(cardNames("New")).toEqual(["Clinic rollout", "Pilot project", "Fleet upgrade"]),
    );
    expect(moves).toEqual([
      { path: `/deals/${pilot.id}/move`, body: { stage: "new", position: 1 } },
    ]);
  });

  test("right into an empty column puts the card at its top", async () => {
    const moves = renderBoard();
    await pickUp("Annual renewal");
    await press("ArrowRight");
    await press("Space");
    await waitFor(() => expect(cardNames("Proposal")).toEqual(["Annual renewal"]));
    expect(moves).toEqual([
      { path: `/deals/${renewal.id}/move`, body: { stage: "proposal", position: 0 } },
    ]);
  });

  test("right moves the card next to the nearest card in the next column", async () => {
    const moves = renderBoard();
    await pickUp("Clinic rollout");
    await press("ArrowRight");
    expect(
      await screen.findByText("Clinic rollout is over Qualified, position 1 of 3."),
    ).toBeInTheDocument();
    await press("Space");
    await waitFor(() =>
      expect(cardNames("Qualified")).toEqual(["Clinic rollout", "Annual renewal", "Pilot project"]),
    );
    expect(moves).toEqual([
      { path: `/deals/${clinic.id}/move`, body: { stage: "qualified", position: 0 } },
    ]);
  });

  test("down moves the card below the next one in its column", async () => {
    const moves = renderBoard();
    await pickUp("Clinic rollout");
    await press("ArrowDown");
    await press("Space");
    await waitFor(() => expect(cardNames("New")).toEqual(["Fleet upgrade", "Clinic rollout"]));
    expect(moves).toEqual([
      { path: `/deals/${clinic.id}/move`, body: { stage: "new", position: 1 } },
    ]);
  });

  test("keys that lead off the board leave the card where it is", async () => {
    const moves = renderBoard();
    await pickUp("Clinic rollout");
    await press("ArrowUp");
    await press("ArrowLeft");
    await press("KeyA");
    await press("Space");
    expect(
      await screen.findByText("Clinic rollout was dropped in New, position 1 of 2."),
    ).toBeInTheDocument();
    expect(cardNames("New")).toEqual(["Clinic rollout", "Fleet upgrade"]);
    expect(moves).toEqual([]);
  });

  test("Escape cancels the move", async () => {
    const moves = renderBoard();
    await pickUp("Pilot project");
    await press("ArrowLeft");
    await press("Escape");
    expect(
      await screen.findByText("Moving Pilot project was cancelled. It's back in Qualified."),
    ).toBeInTheDocument();
    expect(cardNames("Qualified")).toEqual(["Annual renewal", "Pilot project"]);
    expect(moves).toEqual([]);
  });
});

describe("dragging a card with the pointer", () => {
  measureWithBoardLayout();

  /** Press on a card's middle, move past the 5px that starts a drag, then go to `points`. */
  async function drag(name: string, points: Array<{ x: number; y: number }>) {
    const link = await screen.findByRole("link", { name: new RegExp(name) });
    const { left, top, width, height } = layoutOf(link);
    const start = { x: left + width / 2, y: top + height / 2 };
    fireEvent.pointerDown(link, { isPrimary: true, button: 0, clientX: start.x, clientY: start.y });
    for (const point of [{ x: start.x, y: start.y + 10 }, ...points]) {
      fireEvent.pointerMove(document, { clientX: point.x, clientY: point.y });
    }
    fireEvent.pointerUp(document);
  }

  test("dropped below a card in another column, the card goes after it", async () => {
    const moves = renderBoard();
    // Fleet upgrade is New's second card, from 180 to 250; this is below its middle.
    await drag("Pilot project", [{ x: 140, y: 260 }]);
    await waitFor(() =>
      expect(cardNames("New")).toEqual(["Clinic rollout", "Fleet upgrade", "Pilot project"]),
    );
    expect(moves).toEqual([
      { path: `/deals/${pilot.id}/move`, body: { stage: "new", position: 2 } },
    ]);
  });

  test("dropped outside the columns, the card goes back", async () => {
    const moves = renderBoard();
    await drag("Pilot project", [{ x: 5000, y: 5000 }]);
    expect(
      await screen.findByText("Moving Pilot project was cancelled. It's back in Qualified."),
    ).toBeInTheDocument();
    expect(cardNames("Qualified")).toEqual(["Annual renewal", "Pilot project"]);
    expect(moves).toEqual([]);
  });
});
