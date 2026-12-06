import { Briefcase, User } from "lucide-react";
import { Link } from "react-router-dom";
import type { Activity } from "../api/types";
import { formatShortDate } from "../lib/dates";
import { CountChip } from "./Badge";
import { DoneCheckbox, useToggleDone } from "./DoneCheckbox";
import { EmptyState } from "./EmptyState";
import styles from "./FollowUpList.module.css";
import { Panel } from "./Panel";

/** Overdue and Next 7 days, earliest first, each with a Done checkbox (DASH-6, ACT-4). */
export function FollowUpList({ overdue, upcoming }: { overdue: Activity[]; upcoming: Activity[] }) {
  const toggleDone = useToggleDone();
  return (
    <Panel title="Follow-ups">
      {overdue.length === 0 && upcoming.length === 0 ? (
        <EmptyState compact message="No follow-ups due. You're up to date." />
      ) : (
        <div className={styles.groups}>
          <Group title="Overdue" entries={overdue} overdue onToggle={toggleDone} />
          <Group title="Next 7 days" entries={upcoming} onToggle={toggleDone} />
        </div>
      )}
    </Panel>
  );
}

function Group({
  title,
  entries,
  overdue = false,
  onToggle,
}: {
  title: string;
  entries: Activity[];
  overdue?: boolean;
  onToggle: (activity: Activity, done: boolean) => void;
}) {
  const headingId = `follow-ups-${overdue ? "overdue" : "upcoming"}`;
  return (
    <section aria-labelledby={headingId}>
      <h3 id={headingId} className={styles.heading}>
        {title}
        <CountChip count={entries.length} alert={overdue && entries.length > 0} />
      </h3>
      {entries.length === 0 ? (
        <p className={`${styles.none} muted`}>None</p>
      ) : (
        <ul className={styles.list} aria-labelledby={headingId}>
          {entries.map((entry) => {
            const parent = entry.deal
              ? { href: `/deals/${entry.deal.id}`, name: entry.deal.name, Icon: Briefcase }
              : entry.contact
                ? { href: `/contacts/${entry.contact.id}`, name: entry.contact.name, Icon: User }
                : null;
            return (
              <li key={entry.id} className={styles.row}>
                <DoneCheckbox
                  id={`follow-up-${entry.id}`}
                  checked={entry.follow_up_done}
                  onChange={(done) => onToggle(entry, done)}
                  label={`Done: ${entry.description}`}
                  hideLabel
                />
                <div className={styles.body}>
                  <span className={styles.description}>{entry.description}</span>
                  {parent && (
                    <Link to={parent.href} className={styles.parent}>
                      <parent.Icon size={13} aria-hidden />
                      {parent.name}
                    </Link>
                  )}
                </div>
                <span className={overdue ? `${styles.date} ${styles.late}` : styles.date}>
                  {formatShortDate(entry.follow_up_date!)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
