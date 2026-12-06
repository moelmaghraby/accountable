import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Building2, User } from "lucide-react";
import {
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useRef,
  type MouseEvent,
} from "react";
import { Link } from "react-router-dom";
import type { Deal } from "../../api/types";
import { LateBadge } from "../../components/Badge";
import { formatShortDate } from "../../lib/dates";
import { formatMoney } from "../../lib/money";
import type { Stage } from "../../lib/stages";
import type { CardData } from "./announcements";
import { MoveToMenu } from "./MoveToMenu";
import styles from "./Pipeline.module.css";

export interface BoardActions {
  /** Move a card to the top of another column, from its Move to menu. */
  moveTo: (deal: Deal, stage: Stage) => void;
  /** True for a moment after a drag, so the click that ends it doesn't open the deal. */
  isDragging: () => boolean;
}

/** Stable for the life of the board, so cards don't re-render when it's read. */
export const BoardActionsContext = createContext<BoardActions>({
  moveTo: () => {},
  isDragging: () => false,
});

export interface CardFocus {
  /** The card to focus once it's in its new column, after a Move to menu choice. */
  target: { id: number; stage: Stage } | null;
  clear: () => void;
}

export const CardFocusContext = createContext<CardFocus>({ target: null, clear: () => {} });

/** What a card shows (PIPE-3). Also used for the lifted copy that follows the pointer. */
export const DealCardBody = memo(function DealCardBody({ deal }: { deal: Deal }) {
  return (
    <>
      {deal.is_late && (
        <span className={styles.cardLate}>
          <LateBadge />
        </span>
      )}
      <span className={styles.cardName}>{deal.name}</span>
      {deal.organization_name && (
        <span className={styles.cardMeta}>
          <Building2 size={13} aria-hidden />
          {deal.organization_name}
        </span>
      )}
      {deal.main_contact_name && (
        <span className={styles.cardMeta}>
          <User size={13} aria-hidden />
          {deal.main_contact_name}
        </span>
      )}
      <span className={styles.cardFooter}>
        <span>
          <span className={`${styles.cardValue} mono`}>{formatMoney(deal.value_cents)}</span>{" "}
          <span className={styles.cardProbability}>{deal.probability}%</span>
        </span>
        {deal.close_date && (
          <span
            className={deal.is_late ? `${styles.cardDate} ${styles.late} late` : styles.cardDate}
          >
            {formatShortDate(deal.close_date)}
          </span>
        )}
      </span>
    </>
  );
});

/**
 * A card on the board: a link to the deal that can be dragged, with a Move to menu. This
 * part re-renders on every step of a drag (useSortable), so it stays thin and everything
 * inside it is memoized: with a thousand deals, re-rendering every card's menu made each
 * drop take about a second.
 */
export const DealCard = memo(function DealCard({ deal }: { deal: Deal }) {
  const data: CardData = { type: "card", name: deal.name, stage: deal.stage };
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: deal.id,
    data,
  });
  return (
    <li
      ref={setNodeRef}
      className={isDragging ? `${styles.card} ${styles.placeholder}` : styles.card}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      data-deal-id={deal.id}
    >
      <CardContent
        deal={deal}
        listeners={listeners}
        describedBy={attributes["aria-describedby"]}
        setActivatorNodeRef={setActivatorNodeRef}
      />
    </li>
  );
});

const CardContent = memo(function CardContent({
  deal,
  listeners,
  describedBy,
  setActivatorNodeRef,
}: {
  deal: Deal;
  listeners: ReturnType<typeof useSortable>["listeners"];
  describedBy: string;
  setActivatorNodeRef: (node: HTMLElement | null) => void;
}) {
  const actions = useContext(BoardActionsContext);
  const focus = useContext(CardFocusContext);
  const linkRef = useRef<HTMLAnchorElement | null>(null);
  const setLink = useCallback(
    (node: HTMLAnchorElement | null) => {
      linkRef.current = node;
      setActivatorNodeRef(node);
    },
    [setActivatorNodeRef],
  );

  useEffect(() => {
    const target = focus.target;
    if (target && target.id === deal.id && target.stage === deal.stage && linkRef.current) {
      linkRef.current.focus();
      focus.clear();
    }
  }, [focus, deal.id, deal.stage]);

  function onClick(event: MouseEvent) {
    if (actions.isDragging()) event.preventDefault();
  }

  // The card is a link, so it keeps its link role and takes only dnd-kit's instructions.
  return (
    <>
      <Link
        to={`/deals/${deal.id}`}
        className={styles.cardLink}
        ref={setLink}
        onClick={onClick}
        aria-describedby={describedBy}
        {...listeners}
      >
        <DealCardBody deal={deal} />
      </Link>
      <span className={styles.cardMenu}>
        <MoveToMenu deal={deal} onMove={actions.moveTo} />
      </span>
    </>
  );
});
