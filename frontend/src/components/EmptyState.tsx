import type { ReactNode } from "react";
import styles from "./EmptyState.module.css";

/** Says what's missing and what to do next (EMPTY-1). */
export function EmptyState({
  message,
  action,
  compact = false,
}: {
  message: ReactNode;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={compact ? `${styles.empty} ${styles.compact}` : styles.empty}>
      <p>{message}</p>
      {action}
    </div>
  );
}
