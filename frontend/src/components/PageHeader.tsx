import { useEffect, type ReactNode } from "react";
import styles from "./PageHeader.module.css";

export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} · Accountable` : "Accountable";
  }, [title]);
}

/** The title on the page, a one-line description and the page's main action. */
export function PageHeader({
  title,
  description,
  action,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className={styles.header}>
      <div>
        <h1>{title}</h1>
        {description && <p className={styles.description}>{description}</p>}
      </div>
      {action && <div className={styles.action}>{action}</div>}
    </div>
  );
}
