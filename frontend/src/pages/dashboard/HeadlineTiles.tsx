import { CircleDollarSign, Percent, TrendingUp, Trophy, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { Headline } from "../../api/types";
import { formatMoney, formatPercent } from "../../lib/money";
import styles from "./Dashboard.module.css";

function Tile({
  icon: Icon,
  label,
  figure,
  note,
  highlight = false,
}: {
  icon: LucideIcon;
  label: string;
  figure: string;
  note: ReactNode;
  highlight?: boolean;
}) {
  return (
    <div className={styles.tile}>
      <dt className={styles.tileLabel}>
        <Icon size={14} aria-hidden />
        {label}
      </dt>
      <dd
        className={
          highlight ? `${styles.tileFigure} ${styles.highlight} mono` : `${styles.tileFigure} mono`
        }
      >
        {figure}
      </dd>
      <dd className={styles.tileNote}>{note}</dd>
    </div>
  );
}

const plural = (n: number, one: string, many = `${one}s`) => `${n === 1 ? one : many}`;

/** The four headline figures (DASH-1). Revenue won this month is the one in Sea Green. */
export function HeadlineTiles({ headline }: { headline: Headline }) {
  const h = headline;
  return (
    <dl className={styles.tiles}>
      <Tile
        icon={CircleDollarSign}
        label="Open pipeline"
        figure={formatMoney(h.open_pipeline_cents)}
        note={
          <>
            <b>{h.open_deal_count}</b> open {plural(h.open_deal_count, "deal")}
          </>
        }
      />
      <Tile
        icon={TrendingUp}
        label="Expected revenue"
        figure={formatMoney(h.expected_cents)}
        note={
          h.expected_share === null ? (
            "No open deals"
          ) : (
            <>
              <b>{formatPercent(h.expected_share)}</b> of the open pipeline
            </>
          )
        }
      />
      <Tile
        icon={Trophy}
        label="Revenue won this month"
        figure={formatMoney(h.won_this_month_cents)}
        highlight
        note={
          <>
            vs <b>{formatMoney(h.won_last_month_cents)}</b> last month
          </>
        }
      />
      <Tile
        icon={Percent}
        label="Win rate, 12 months"
        figure={formatPercent(h.win_rate)}
        note={
          h.win_rate === null ? (
            "No deals closed in 12 months"
          ) : (
            <>
              <b>{h.won_count}</b> won, <b>{h.lost_count}</b> lost
            </>
          )
        }
      />
    </dl>
  );
}
