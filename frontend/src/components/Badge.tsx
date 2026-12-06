import { STAGE_INFO, STATUS_INFO, type Stage, type Status } from "../lib/stages";
import styles from "./Badge.module.css";

function Pill({
  label,
  tint,
  ink,
  mark,
}: {
  label: string;
  tint: string;
  ink: string;
  mark: string;
}) {
  return (
    <span className={styles.badge} style={{ background: tint, color: ink }}>
      <span className={styles.dot} style={{ background: mark }} aria-hidden />
      {label}
    </span>
  );
}

/** A stage, always with its name next to its color (A11Y-3). */
export function StageBadge({ stage }: { stage: Stage }) {
  const info = STAGE_INFO[stage];
  return <Pill label={info.label} tint={info.tint} ink={info.ink} mark={info.mark} />;
}

export function StatusBadge({ status }: { status: Status }) {
  const info = STATUS_INFO[status];
  return <Pill label={info.label} tint={info.tint} ink={info.ink} mark={info.mark} />;
}

export function LateBadge() {
  return <span className={styles.late}>Late</span>;
}

export function CountChip({
  count,
  alert = false,
  label,
}: {
  count: number;
  alert?: boolean;
  label?: string;
}) {
  return (
    <span className={alert ? `${styles.chip} ${styles.alert}` : styles.chip} aria-label={label}>
      {count}
    </span>
  );
}
