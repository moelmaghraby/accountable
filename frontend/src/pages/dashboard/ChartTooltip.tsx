import { formatMoney } from "../../lib/money";
import type { ChartPoint } from "./chartData";
import styles from "./Dashboard.module.css";

/**
 * The month, the number of deals won and the revenue. Inside the Midnight panel it's white
 * with light-mode ink in both modes; elsewhere it's a raised surface that follows the mode.
 */
export function ChartTooltip({
  active,
  payload,
  onMidnight = false,
}: {
  active?: boolean;
  payload?: Array<{ payload: ChartPoint }>;
  onMidnight?: boolean;
}) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  const surface = onMidnight ? `${styles.tooltipOnMidnight} light-surface` : styles.tooltipRaised;
  return (
    <div className={`${styles.tooltip} ${surface}`}>
      <p className={styles.tooltipMonth}>{point.long}</p>
      <p>
        <span className="mono">{point.deals_won}</span> {point.deals_won === 1 ? "deal" : "deals"}{" "}
        won
      </p>
      <p className="mono">{formatMoney(point.revenue_cents)}</p>
    </div>
  );
}
