import { ArrowRight, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import type { StageBlock } from "../../api/types";
import { Button, ButtonLink } from "../../components/Button";
import { EmptyState } from "../../components/EmptyState";
import { Panel } from "../../components/Panel";
import { formatMoney, formatPercent } from "../../lib/money";
import { STAGE_INFO } from "../../lib/stages";
import styles from "./Dashboard.module.css";

/** A block per open stage, as wide as its share of the open value (DASH-4). */
export function PipelineByStage({
  blocks,
  onNewDeal,
}: {
  blocks: StageBlock[];
  onNewDeal: () => void;
}) {
  const empty = blocks.every((block) => block.count === 0);
  return (
    <Panel
      title="Pipeline by stage"
      actions={
        <ButtonLink to="/pipeline" variant="quiet" size="small" icon={ArrowRight}>
          Open pipeline
        </ButtonLink>
      }
    >
      {empty ? (
        <EmptyState
          compact
          message="No open deals. Add a deal to start your pipeline."
          action={
            <Button variant="secondary" icon={Plus} onClick={onNewDeal}>
              New deal
            </Button>
          }
        />
      ) : (
        <ul className={styles.blocks}>
          {blocks.map((block) => {
            const info = STAGE_INFO[block.stage];
            return (
              <li
                key={block.stage}
                className={styles.blockItem}
                style={{ flexGrow: Math.max(block.share ?? 0, 0.001) }}
              >
                <Link
                  to="/pipeline"
                  className={styles.block}
                  style={{ background: info.fill, color: info.onFill }}
                  aria-label={`${info.label}: ${formatMoney(block.value_cents)}, open the pipeline`}
                >
                  <span>{info.label}</span>
                  <span className="mono">{formatMoney(block.value_cents)}</span>
                </Link>
                <p className={styles.blockNote}>
                  {block.count} {block.count === 1 ? "deal" : "deals"} ·{" "}
                  {formatPercent(block.share)}
                </p>
                <p className={styles.blockNote}>Expected {formatMoney(block.expected_cents)}</p>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
