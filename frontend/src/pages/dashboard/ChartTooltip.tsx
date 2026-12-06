import { formatMoney } from "../../lib/money";
import type { ChartPoint } from "./chartData";
import styles from "./Dashboard.module.css";

/** A white tooltip with the month, the number of deals won and the revenue. */
export function ChartTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: ChartPoint }>;
}) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className={styles.tooltip}>
      <p className={styles.tooltipMonth}>{point.long}</p>
      <p>
        <span className="mono">{point.deals_won}</span> {point.deals_won === 1 ? "deal" : "deals"}{" "}
        won
      </p>
      <p className="mono">{formatMoney(point.revenue_cents)}</p>
    </div>
  );
}
