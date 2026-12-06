import type { FunnelRow } from "../../api/types";
import { EmptyState } from "../../components/EmptyState";
import { Panel } from "../../components/Panel";
import { formatMoney, formatPercent } from "../../lib/money";
import { STAGE_INFO } from "../../lib/stages";
import styles from "./Dashboard.module.css";

/** The value reaching each stage, New to Won, and its share of New's value (DASH-3). */
export function Funnel({ rows }: { rows: FunnelRow[] }) {
  const won = rows.find((row) => row.stage === "won");
  const empty = rows.every((row) => row.value_cents === 0);
  return (
    <Panel title="Sales funnel">
      {empty ? (
        <EmptyState
          compact
          message="No deals yet. The funnel fills in as deals move through the stages."
        />
      ) : (
        <>
          <ol className={styles.funnel}>
            {rows.map((row) => {
              const info = STAGE_INFO[row.stage];
              return (
                <li key={row.stage} className={styles.funnelRow}>
                  <div className={styles.funnelHead}>
                    <span className={styles.stageName}>
                      <span className={styles.dot} style={{ background: info.mark }} aria-hidden />
                      {info.label}
                    </span>
                    <span>
                      <span className="mono">{formatMoney(row.value_cents)}</span>
                      <span className={styles.share}> · {formatPercent(row.share)}</span>
                    </span>
                  </div>
                  <div className={styles.track} aria-hidden>
                    <div
                      className={styles.bar}
                      style={{ width: `${(row.share ?? 0) * 100}%`, background: info.fill }}
                    />
                  </div>
                </li>
              );
            })}
          </ol>
          {won && (
            <p className={styles.funnelNote}>
              <b>{formatPercent(won.share)}</b> of the value that entered New was won.
            </p>
          )}
        </>
      )}
    </Panel>
  );
}
