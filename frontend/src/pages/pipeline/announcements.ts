/**
 * What a screen reader hears while a card is moved with the keyboard or pointer (PIPE-6).
 * Pure functions of the dnd-kit event data, so they can be tested on their own.
 */
import type {
  Announcements,
  DragEndEvent,
  DragOverEvent,
  DragStartEvent,
  ScreenReaderInstructions,
} from "@dnd-kit/core";
import { STAGE_INFO, type Stage } from "../../lib/stages";

export interface CardData {
  type: "card";
  name: string;
  stage: Stage;
  sortable?: { containerId: string | number; index: number; items: Array<string | number> };
}

export interface ColumnData {
  type: "column";
  stage: Stage;
  ids: number[];
}

type Data = CardData | ColumnData | undefined;
type Over = DragOverEvent["over"];
type Active = DragStartEvent["active"];

export const instructions: ScreenReaderInstructions = {
  draggable:
    "To move this deal, press Space. Use the arrow keys to move it between and within columns. " +
    "Press Space again to drop it, or Escape to cancel. Press Enter to open the deal.",
};

export function pickedUp(name: string) {
  return `Picked up ${name}.`;
}

export function overText(name: string, stage: Stage, position: number, total: number) {
  return `${name} is over ${STAGE_INFO[stage].label}, position ${position} of ${total}.`;
}

export function droppedText(name: string, stage: Stage, position: number, total: number) {
  return `${name} was dropped in ${STAGE_INFO[stage].label}, position ${position} of ${total}.`;
}

export function cancelledText(name: string, stage: Stage) {
  return `Moving ${name} was cancelled. It's back in ${STAGE_INFO[stage].label}.`;
}

/** Where the active card would land: the stage, its position from 1 and the column's size. */
export function landing(
  active: Active,
  over: Over,
): { stage: Stage; position: number; total: number } | null {
  if (!over) return null;
  const data = over.data.current as Data;
  if (!data) return null;
  if (data.type === "column") {
    const ids = data.ids.filter((id) => id !== active.id);
    return { stage: data.stage, position: ids.length + 1, total: ids.length + 1 };
  }
  const sortable = data.sortable;
  if (!sortable) return null;
  const includesActive = sortable.items.includes(active.id);
  return {
    stage: sortable.containerId as Stage,
    position: sortable.index + 1,
    total: sortable.items.length + (includesActive ? 0 : 1),
  };
}

function nameOf(active: Active) {
  return (active.data.current as CardData | undefined)?.name ?? "The deal";
}

function startStage(active: Active) {
  return (active.data.current as CardData | undefined)?.stage;
}

/**
 * The announcements for one board. dnd-kit also reports the card's own starting place, and
 * the same place again after a column opens its gap; those repeats are left out, so the
 * screen reader hears "Picked up" and then only real changes.
 */
export function createAnnouncements(): Announcements {
  let last: string | null = null;
  const key = (place: { stage: Stage; position: number; total: number }) =>
    `${place.stage}:${place.position}:${place.total}`;
  return {
    onDragStart: ({ active }) => {
      const sortable = (active.data.current as CardData | undefined)?.sortable;
      last = sortable
        ? `${sortable.containerId}:${sortable.index + 1}:${sortable.items.length}`
        : null;
      return pickedUp(nameOf(active));
    },
    onDragOver: ({ active, over }) => {
      const place = landing(active, over);
      if (!place || key(place) === last) return undefined;
      last = key(place);
      return overText(nameOf(active), place.stage, place.position, place.total);
    },
    onDragEnd: ({ active, over }: DragEndEvent) => {
      last = null;
      const place = landing(active, over);
      if (place) return droppedText(nameOf(active), place.stage, place.position, place.total);
      const start = startStage(active);
      return start ? cancelledText(nameOf(active), start) : undefined;
    },
    onDragCancel: ({ active }) => {
      last = null;
      const start = startStage(active);
      return start ? cancelledText(nameOf(active), start) : undefined;
    },
  };
}
