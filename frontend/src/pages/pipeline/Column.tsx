import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import { memo, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { Deal, Totals } from "../../api/types";
import { Button } from "../../components/Button";
import { formatMoney } from "../../lib/money";
import { STAGE_INFO, type FillTone, type Stage } from "../../lib/stages";
import type { ColumnData } from "./announcements";
import { DealCard } from "./DealCard";
import styles from "./Pipeline.module.css";

export const columnId = (stage: Stage) => `column-${stage}`;

/**
 * Cards are rendered in batches as the column scrolls. Every rendered card re-renders on
 * each step of a drag, and with a thousand deals that made drops slow; a column shows
 * about eight cards at a time. Positions still count every card in the column.
 */
export const BATCH = 20;

const ADD_WASH: Record<FillTone, string> = {
  light: styles.addOnLight,
  dark: styles.addOnDark,
  strong: styles.addOnStrong,
};

const EMPTY: Partial<Record<Stage, string>> = {
  won: "No deals won in the last 90 days.",
  lost: "No deals lost in the last 90 days.",
};

interface ColumnProps {
  stage: Stage;
  totals: Totals;
  cards: Deal[];
  onAdd: (stage: Stage) => void;
}

/** One stage: the heading pill, its totals, its cards and, for Won and Lost, the 90-day note. */
export const Column = memo(ColumnView, sameColumn);

/** Totals arrive as a new object after every move; compare the figures. */
function sameColumn(a: ColumnProps, b: ColumnProps) {
  return (
    a.stage === b.stage &&
    a.cards === b.cards &&
    a.onAdd === b.onAdd &&
    a.totals.count === b.totals.count &&
    a.totals.value_cents === b.totals.value_cents &&
    a.totals.expected_cents === b.totals.expected_cents
  );
}

function ColumnView({ stage, totals, cards, onAdd }: ColumnProps) {
  const info = STAGE_INFO[stage];
  const ids = cards.map((card) => card.id);
  const data: ColumnData = { type: "column", stage, ids };
  const { setNodeRef, isOver } = useDroppable({ id: columnId(stage), data });
  const headingId = `column-heading-${stage}`;
  const [limit, setLimit] = useState(BATCH);
  const listRef = useRef<HTMLUListElement>(null);
  const moreRef = useRef<HTMLLIElement>(null);
  const hasMore = cards.length > limit;

  // When the end of the rendered cards scrolls into view, render the next batch.
  useEffect(() => {
    const more = moreRef.current;
    if (!hasMore || !more || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setLimit((current) => current + BATCH);
      },
      { root: listRef.current, rootMargin: "400px 0px" },
    );
    observer.observe(more);
    return () => observer.disconnect();
  }, [hasMore, limit]);

  return (
    <section
      ref={setNodeRef}
      className={isOver ? `${styles.column} ${styles.columnOver}` : styles.column}
      aria-labelledby={headingId}
    >
      <header
        className={`${styles.pill} solid-fill`}
        style={{ background: info.fill, color: info.onFill }}
      >
        <h2 id={headingId} className={styles.pillName}>
          {info.label}
          <span
            className={`${styles.pillCount} mono`}
            aria-label={`${totals.count} ${totals.count === 1 ? "deal" : "deals"}`}
          >
            {totals.count}
          </span>
        </h2>
        <button
          type="button"
          className={`${styles.add} ${ADD_WASH[info.fillTone]}`}
          aria-label={`Add deal to ${info.label}`}
          onClick={() => onAdd(stage)}
        >
          <Plus size={16} aria-hidden />
        </button>
      </header>
      <p className={styles.columnTotals}>
        <span className="mono">{formatMoney(totals.value_cents)}</span>
        <span className={styles.expected}>Expected {formatMoney(totals.expected_cents)}</span>
      </p>
      <SortableContext id={stage} items={ids} strategy={verticalListSortingStrategy}>
        <ul ref={listRef} className={styles.cards} aria-labelledby={headingId}>
          {cards.slice(0, limit).map((card) => (
            <DealCard key={card.id} deal={card} />
          ))}
          {hasMore && (
            <li ref={moreRef} className={styles.more}>
              Loading more deals
            </li>
          )}
        </ul>
      </SortableContext>
      {cards.length === 0 && (
        <div className={styles.empty}>
          <p>{EMPTY[stage] ?? `No deals in ${info.label}.`}</p>
          {info.open && (
            <Button variant="secondary" size="small" icon={Plus} onClick={() => onAdd(stage)}>
              Add deal
            </Button>
          )}
        </div>
      )}
      {!info.open && (
        <p className={styles.note}>
          Deals closed more than 90 days ago are in <Link to={`/deals?stage=${stage}`}>Deals</Link>
        </p>
      )}
    </section>
  );
}
