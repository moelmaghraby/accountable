import { BarChart3, Table2 } from "lucide-react";
import { useState } from "react";
import type { Month } from "../../api/types";
import { Button } from "../../components/Button";
import { monthLong } from "../../lib/dates";
import { formatMoney } from "../../lib/money";
import styles from "./Dashboard.module.css";

export const NO_WINS = "No deals won in the last 12 months.";

/** "View as table" and back (DASH-8). */
export function useChartView() {
  const [asTable, setAsTable] = useState(false);
  const toggle = (
    <Button
      variant="quiet"
      size="small"
      icon={asTable ? BarChart3 : Table2}
      onClick={() => setAsTable((v) => !v)}
    >
      {asTable ? "View as chart" : "View as table"}
    </Button>
  );
  return { asTable, toggle };
}

/** The same 12 months and figures as the charts, as a table. */
export function ChartTable({ months, caption }: { months: Month[]; caption: string }) {
  if (months.every((m) => m.revenue_cents === 0 && m.deals_won === 0)) {
    return <p className={styles.chartEmptyText}>{NO_WINS}</p>;
  }
  return (
    <table className={styles.chartTable}>
      <caption className="visually-hidden">{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Month</th>
          <th scope="col" className={styles.num}>
            Deals won
          </th>
          <th scope="col" className={styles.num}>
            Revenue won
          </th>
        </tr>
      </thead>
      <tbody>
        {months.map((m) => (
          <tr key={m.month}>
            <th scope="row">{monthLong(m.month)}</th>
            <td className={`${styles.num} mono`}>{m.deals_won}</td>
            <td className={`${styles.num} mono`}>{formatMoney(m.revenue_cents)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
