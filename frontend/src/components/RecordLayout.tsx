import type { ReactNode } from "react";
import styles from "./RecordLayout.module.css";

/** Record pages: details on the left (about a third), linked records and the timeline on the right. */
export function RecordLayout({ details, children }: { details: ReactNode; children: ReactNode }) {
  return (
    <div className={styles.layout}>
      <div className={styles.details}>{details}</div>
      <div className={styles.main}>{children}</div>
    </div>
  );
}

export function DetailList({
  items,
}: {
  items: Array<{ label: string; value: ReactNode; mono?: boolean }>;
}) {
  return (
    <dl className={styles.list}>
      {items.map((item) => (
        <div key={item.label} className={styles.item}>
          <dt>{item.label}</dt>
          <dd className={item.mono ? "mono" : undefined}>
            {item.value ?? <span className="muted">Not set</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function DetailsHeader({
  eyebrow,
  title,
  badges,
}: {
  eyebrow: string;
  title: string;
  badges?: ReactNode;
}) {
  return (
    <div className={styles.header}>
      <p className={styles.eyebrow}>{eyebrow}</p>
      <h1 className={styles.title}>{title}</h1>
      {badges && <div className={styles.badges}>{badges}</div>}
    </div>
  );
}

export function DetailsActions({ children }: { children: ReactNode }) {
  return <div className={styles.actions}>{children}</div>;
}

export function Figures({ items }: { items: Array<{ label: string; value: string }> }) {
  return (
    <div className={styles.figures}>
      {items.map((item) => (
        <div key={item.label} className={styles.figure}>
          <span className={styles.figureLabel}>{item.label}</span>
          <span className={`${styles.figureValue} mono`}>{item.value}</span>
        </div>
      ))}
    </div>
  );
}

/** A simple list of linked records inside a panel. */
export function LinkedList({ children }: { children: ReactNode }) {
  return <ul className={styles.linked}>{children}</ul>;
}
