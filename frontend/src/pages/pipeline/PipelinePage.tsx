import { Briefcase, CircleDollarSign, Plus, TrendingUp } from "lucide-react";
import { useCallback, useState } from "react";
import { usePipeline } from "../../api/queries";
import { Button } from "../../components/Button";
import { LoadState } from "../../components/LoadState";
import { usePageTitle } from "../../components/PageHeader";
import { MidnightPanel } from "../../components/Panel";
import { formatMoney } from "../../lib/money";
import type { Stage } from "../../lib/stages";
import { DealForm } from "../deals/DealForm";
import { Board } from "./Board";
import styles from "./Pipeline.module.css";

export function PipelinePage() {
  usePageTitle("Pipeline");
  const pipeline = usePipeline();
  const [adding, setAdding] = useState<{ stage?: Stage } | null>(null);
  const onAdd = useCallback((stage: Stage) => setAdding({ stage }), []);
  const totals = pipeline.data?.totals;

  return (
    <>
      <MidnightPanel className={styles.header}>
        <div>
          <h1 className={styles.title}>Pipeline</h1>
          <p className={styles.hint}>Drag a card to change its stage or its place in a column.</p>
        </div>
        <div className={styles.headerRight}>
          {totals && (
            <dl className={styles.tiles}>
              <div className={styles.tile}>
                <dt>
                  <Briefcase size={14} aria-hidden /> Open deals
                </dt>
                <dd className="mono">{totals.count}</dd>
              </div>
              <div className={styles.tile}>
                <dt>
                  <CircleDollarSign size={14} aria-hidden /> Total value
                </dt>
                <dd className="mono">{formatMoney(totals.value_cents)}</dd>
              </div>
              <div className={styles.tile}>
                <dt>
                  <TrendingUp size={14} aria-hidden /> Expected revenue
                </dt>
                <dd className={`${styles.highlight} mono`}>{formatMoney(totals.expected_cents)}</dd>
              </div>
            </dl>
          )}
          <Button variant="primary" icon={Plus} onClick={() => setAdding({})}>
            New deal
          </Button>
        </div>
      </MidnightPanel>
      {pipeline.data === undefined ? (
        <LoadState what="the pipeline" error={pipeline.error} onRetry={() => pipeline.refetch()} />
      ) : (
        <Board board={pipeline.data} onAdd={onAdd} />
      )}
      <DealForm
        open={adding !== null}
        onOpenChange={(open) => !open && setAdding(null)}
        initial={adding ?? undefined}
      />
    </>
  );
}
