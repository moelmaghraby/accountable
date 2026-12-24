import { Briefcase, User } from "lucide-react";
import { Link } from "react-router-dom";
import type { Activity } from "../../api/types";
import { ACTIVITY_ICONS, ACTIVITY_LABELS, ACTIVITY_TINTS } from "../../components/activityIcons";
import { EmptyState } from "../../components/EmptyState";
import { Panel } from "../../components/Panel";
import { EntrySource } from "../../components/Timeline";
import timelineStyles from "../../components/Timeline.module.css";
import { formatDateTime, timeAgo } from "../../lib/dates";
import styles from "./Dashboard.module.css";

/** The 10 newest activities of any kind, each with who added it (DASH-5). */
export function RecentActivity({ entries }: { entries: Activity[] }) {
  return (
    <Panel title="Recent activity">
      {entries.length === 0 ? (
        <EmptyState
          compact
          message="Nothing logged yet. Log a call, email or note on a contact or deal."
        />
      ) : (
        <ol className={timelineStyles.timeline}>
          {entries.map((entry) => {
            const Icon = ACTIVITY_ICONS[entry.kind];
            const parent = entry.deal
              ? { href: `/deals/${entry.deal.id}`, name: entry.deal.name, ParentIcon: Briefcase }
              : entry.contact
                ? {
                    href: `/contacts/${entry.contact.id}`,
                    name: entry.contact.name,
                    ParentIcon: User,
                  }
                : null;
            return (
              <li
                key={entry.id}
                className={
                  entry.is_system
                    ? `${timelineStyles.entry} ${timelineStyles.system}`
                    : timelineStyles.entry
                }
              >
                <span className={timelineStyles.icon} style={ACTIVITY_TINTS[entry.kind]}>
                  <Icon size={16} aria-hidden />
                  <span className="visually-hidden">{ACTIVITY_LABELS[entry.kind]}</span>
                </span>
                <div className={timelineStyles.body}>
                  <p className={timelineStyles.description}>{entry.description}</p>
                  <EntrySource
                    link={
                      parent && (
                        <Link to={parent.href} className={timelineStyles.link}>
                          <parent.ParentIcon size={14} aria-hidden />
                          {parent.name}
                        </Link>
                      )
                    }
                    addedBy={entry.created_by}
                  />
                </div>
                <time
                  dateTime={entry.occurred_at}
                  className={styles.ago}
                  title={formatDateTime(entry.occurred_at)}
                >
                  {timeAgo(entry.occurred_at)}
                </time>
              </li>
            );
          })}
        </ol>
      )}
    </Panel>
  );
}
