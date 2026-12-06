import { useId, type ReactNode } from "react";
import styles from "./Panel.module.css";

interface PanelProps {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  /** The heading level for the title; panels on a page are h2. */
  headingLevel?: 2 | 3;
}

export function Panel({ title, actions, children, className, headingLevel = 2 }: PanelProps) {
  const id = useId();
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <section
      className={[styles.panel, className].filter(Boolean).join(" ")}
      aria-labelledby={title ? id : undefined}
    >
      {(title || actions) && (
        <header className={styles.header}>
          {title && (
            <Heading id={id} className={styles.title}>
              {title}
            </Heading>
          )}
          {actions && <div className={styles.actions}>{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

/** The dark panel that leads the dashboard and the pipeline. */
export function MidnightPanel({
  children,
  className,
  label,
}: {
  children: ReactNode;
  className?: string;
  label?: string;
}) {
  return (
    <section
      className={[styles.midnight, "midnight", className].filter(Boolean).join(" ")}
      aria-label={label}
    >
      {children}
    </section>
  );
}
