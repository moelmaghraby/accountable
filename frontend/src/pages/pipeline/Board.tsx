import {
  closestCenter,
  DndContext,
  DragOverlay,
  getFirstCollision,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useMoveDeal, type MoveVariables } from "../../api/queries";
import type { Deal, Pipeline } from "../../api/types";
import { STAGE_INFO, STAGES, type Stage } from "../../lib/stages";
import { createAnnouncements, instructions } from "./announcements";
import { Column, columnId } from "./Column";
import { BoardActionsContext, CardFocusContext, DealCardBody, type BoardActions, type CardFocus } from "./DealCard";
import styles from "./Pipeline.module.css";

type Order = Record<Stage, number[]>;

function orderOf(board: Pipeline): Order {
  return Object.fromEntries(board.columns.map((c) => [c.stage, c.cards.map((card) => card.id)])) as Order;
}

const stageOfColumnId = (id: UniqueIdentifier): Stage | null => {
  const match = typeof id === "string" && id.startsWith("column-") ? (id.slice(7) as Stage) : null;
  return match && STAGES.includes(match) ? match : null;
};

function findStage(order: Order, id: UniqueIdentifier): Stage | null {
  return stageOfColumnId(id) ?? STAGES.find((stage) => order[stage].includes(id as number)) ?? null;
}

/** The six columns, with drag and drop and the keyboard (PIPE-4, PIPE-6). */
export function Board({ board, onAdd }: { board: Pipeline; onAdd: (stage: Stage) => void }) {
  const [focusTarget, setFocusTarget] = useState<{ id: number; stage: Stage } | null>(null);
  const move = useMoveDeal(
    useCallback((variables: MoveVariables) => {
      toast.error(`Couldn't move ${variables.dealName}. Try again.`);
      // The card went back, so a "Move to" waiting to focus it there no longer applies.
      setFocusTarget((target) => (target?.id === variables.dealId ? null : target));
    }, []),
  );


  const cardsById = useMemo(() => {
    const map = new Map<number, Deal>();
    for (const column of board.columns) for (const card of column.cards) map.set(card.id, card);
    return map;
  }, [board]);

  // While a card is held, `preview` is where every card would be if it were dropped now.
  const [preview, setPreview] = useState<Order | null>(null);
  const [activeId, setActiveId] = useState<number | null>(null);
  const start = useRef<{ stage: Stage; index: number } | null>(null);
  const dragging = useRef(false);
  const boardOrder = useMemo(() => orderOf(board), [board]);
  const order = preview ?? boardOrder;
  const orderRef = useRef(order);
  orderRef.current = order;

  const announcements = useMemo(createAnnouncements, []);

  /**
   * Arrow keys with the card held: left and right go to the nearest card in the next column
   * (or the column, if it's empty), up and down to the next card in the column. dnd-kit's
   * general version compares positions, and cards in the same column, at the same x but for
   * rounding, could count as being to the right.
   */
  const coordinateGetter: KeyboardCoordinateGetter = useCallback((event, { context }) => {
    const { active, over, collisionRect, droppableRects } = context;
    const direction = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 1, ArrowUp: -1 }[event.code];
    if (!direction || !active || !collisionRect) return undefined;
    event.preventDefault();
    const order = orderRef.current;
    const stage = findStage(order, active.id);
    if (!stage) return undefined;
    const topLeft = (id: UniqueIdentifier) => {
      const rect = droppableRects.get(id);
      return rect ? { x: rect.left, y: rect.top } : undefined;
    };

    if (event.code === "ArrowDown" || event.code === "ArrowUp") {
      const ids = order[stage];
      const current = over && ids.includes(over.id as number) ? over.id : active.id;
      const target = ids[ids.indexOf(current as number) + direction];
      return target === undefined ? undefined : topLeft(target);
    }

    const next = STAGES[STAGES.indexOf(stage) + direction];
    if (!next) return undefined;
    const ids = order[next];
    if (ids.length === 0) return topLeft(columnId(next));
    const middle = collisionRect.top + collisionRect.height / 2;
    let nearest = ids[0];
    let distance = Infinity;
    for (const id of ids) {
      const rect = droppableRects.get(id);
      if (!rect) continue;
      const d = Math.abs(rect.top + rect.height / 2 - middle);
      if (d < distance) {
        distance = d;
        nearest = id;
      }
    }
    return topLeft(nearest);
  }, []);

  const sensors = useSensors(
    // 5px before a drag starts, so a click still opens the deal.
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    // Space picks up and drops; Enter is left to open the deal.
    useSensor(KeyboardSensor, {
      coordinateGetter,
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space"] },
    }),
  );
  // A drop keeps its preview until the optimistic update replaces the board, so the card
  // never flashes back to where it was. A board change while a card is held is ignored.
  useEffect(() => {
    if (!dragging.current) setPreview(null);
  }, [board]);

  const [message, setMessage] = useState("");

  const submit = useCallback(
    (deal: Deal, stage: Stage, position: number) => {
      move.mutate({ dealId: deal.id, dealName: deal.name, stage, position });
    },
    [move],
  );

  const submitRef = useRef(submit);
  submitRef.current = submit;
  const actions: BoardActions = useMemo(
    () => ({
      moveTo: (deal, stage) => {
        submitRef.current(deal, stage, 0);
        setFocusTarget({ id: deal.id, stage });
        setMessage(`${deal.name} moved to the top of ${STAGE_INFO[stage].label}.`);
      },
      isDragging: () => dragging.current,
    }),
    [],
  );
  const focus: CardFocus = useMemo(() => ({ target: focusTarget, clear: () => setFocusTarget(null) }), [focusTarget]);

  // Each column's cards keep their identity until that column changes, so an unchanged
  // column doesn't re-render.
  const columnCards = useRef(new Map<Stage, { ids: number[]; byId: Map<number, Deal>; cards: Deal[] }>());
  function cardsFor(stage: Stage): Deal[] {
    const ids = order[stage];
    const cached = columnCards.current.get(stage);
    if (cached && cached.ids === ids && cached.byId === cardsById) return cached.cards;
    const cards = ids.map((id) => cardsById.get(id)).filter((card): card is Deal => card !== undefined);
    // A new board after another column's move still has the same cards here.
    const same = cached && cached.cards.length === cards.length && cached.cards.every((c, i) => c === cards[i]);
    const result = same ? cached.cards : cards;
    columnCards.current.set(stage, { ids, byId: cardsById, cards: result });
    return result;
  }

  /**
   * Prefer what's under the pointer; with the keyboard, what the card overlaps. Over a
   * column with cards, pick the nearest card in it, so the gap opens in the right place.
   */
  const collisionDetection: CollisionDetection = useCallback((args) => {
    const pointer = pointerWithin(args);
    const hits = pointer.length > 0 ? pointer : rectIntersection(args);
    const overId = getFirstCollision(hits, "id");
    if (overId == null) return [];
    const stage = stageOfColumnId(overId);
    if (stage) {
      const ids = orderRef.current[stage];
      if (ids.length > 0) {
        const nearest = closestCenter({
          ...args,
          droppableContainers: args.droppableContainers.filter((c) => ids.includes(c.id as number)),
        });
        if (nearest.length > 0) return nearest;
      }
    }
    return [{ id: overId }];
  }, []);

  function onDragStart({ active }: DragStartEvent) {
    const current = orderOf(board);
    const stage = findStage(current, active.id)!;
    start.current = { stage, index: current[stage].indexOf(active.id as number) };
    dragging.current = true;
    setPreview(current);
    setActiveId(active.id as number);
  }

  // Moving into another column changes the preview, so that column opens a gap.
  function onDragOver({ active, over }: DragOverEvent) {
    if (!over || !preview) return;
    const from = findStage(preview, active.id);
    const to = findStage(preview, over.id);
    if (!from || !to || from === to) return;
    setPreview((current) => {
      if (!current) return current;
      const target = current[to];
      const overIndex = target.indexOf(over.id as number);
      let index = target.length;
      if (overIndex >= 0) {
        const translated = active.rect.current.translated;
        const below = translated && translated.top > over.rect.top + over.rect.height / 2;
        index = overIndex + (below ? 1 : 0);
      }
      return {
        ...current,
        [from]: current[from].filter((id) => id !== active.id),
        [to]: [...target.slice(0, index), active.id as number, ...target.slice(index)],
      };
    });
  }

  function finish() {
    setActiveId(null);
    start.current = null;
    // Leave the flag up until the click that may follow the pointer's release has passed.
    setTimeout(() => {
      dragging.current = false;
    }, 0);
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const began = start.current;
    if (!preview || !began || !over) {
      setPreview(null);
      finish();
      return;
    }
    const stage = findStage(preview, active.id)!;
    let ids = preview[stage];
    const overIndex = ids.indexOf(over.id as number);
    const activeIndex = ids.indexOf(active.id as number);
    if (overIndex >= 0 && overIndex !== activeIndex) ids = arrayMove(ids, activeIndex, overIndex);
    const position = ids.indexOf(active.id as number);
    finish();
    if (stage !== began.stage || position !== began.index) {
      setPreview({ ...preview, [stage]: ids });
      submit(cardsById.get(active.id as number)!, stage, position);
    } else {
      setPreview(null);
    }
  }

  function onDragCancel() {
    setPreview(null);
    finish();
  }

  const activeCard = activeId === null ? null : cardsById.get(activeId);

  return (
    <BoardActionsContext.Provider value={actions}>
      <CardFocusContext.Provider value={focus}>
        <DndContext
          sensors={sensors}
          collisionDetection={collisionDetection}
          measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
          accessibility={{ announcements, screenReaderInstructions: instructions }}
          onDragStart={onDragStart}
          onDragOver={onDragOver}
          onDragEnd={onDragEnd}
          onDragCancel={onDragCancel}
        >
          <div className={styles.board}>
            {board.columns.map((column) => (
              <Column
                key={column.stage}
                stage={column.stage}
                totals={column}
                cards={cardsFor(column.stage)}
                onAdd={onAdd}
              />
            ))}
          </div>
          <DragOverlay dropAnimation={null}>
            {activeCard ? (
              <div className={`${styles.card} ${styles.lifted}`}>
                <div className={styles.cardLink}>
                  <DealCardBody deal={activeCard} />
                </div>
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
        <p className="visually-hidden" aria-live="polite">
          {message}
        </p>
      </CardFocusContext.Provider>
    </BoardActionsContext.Provider>
  );
}

export { columnId };
