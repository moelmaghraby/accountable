import { Briefcase, Plus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useDelete } from "../api/queries";
import type { Activity, PersonRef } from "../api/types";
import { formatDateTime, formatShortDate, timeAgo } from "../lib/dates";
import { ActivityDialog, type ActivityParent } from "./ActivityDialog";
import { ACTIVITY_ICONS, ACTIVITY_LABELS, ACTIVITY_TINTS } from "./activityIcons";
import { Button } from "./Button";
import { ConfirmDeleteDialog, type DeleteTarget } from "./ConfirmDeleteDialog";
import { RowMenu } from "./DataTable";
import { DoneCheckbox, useToggleDone } from "./DoneCheckbox";
import { EmptyState } from "./EmptyState";
import { Panel } from "./Panel";
import styles from "./Timeline.module.css";

interface TimelineProps {
  entries: Activity[];
  /** On a contact's timeline, entries from a deal name the deal with a link. */
  showDealLinks?: boolean;
  onLog: () => void;
  onEdit: (activity: Activity) => void;
  onDelete: (activity: Activity) => void;
  onToggleDone: (activity: Activity, done: boolean) => void;
}

/** Timeline entries, newest first (ACT-2, ACT-3). */
export function Timeline({
  entries,
  showDealLinks,
  onLog,
  onEdit,
  onDelete,
  onToggleDone,
}: TimelineProps) {
  if (entries.length === 0) {
    return (
      <EmptyState
        message="Nothing logged yet. Log a call, email or note to keep track."
        action={
          <Button variant="secondary" icon={Plus} onClick={onLog}>
            Log activity
          </Button>
        }
      />
    );
  }
  return (
    <ol className={styles.timeline}>
      {entries.map((entry) => (
        <TimelineEntry
          key={entry.id}
          entry={entry}
          showDealLink={!!showDealLinks && entry.deal !== null}
          onEdit={onEdit}
          onDelete={onDelete}
          onToggleDone={onToggleDone}
        />
      ))}
    </ol>
  );
}

function TimelineEntry({
  entry,
  showDealLink,
  onEdit,
  onDelete,
  onToggleDone,
}: {
  entry: Activity;
  showDealLink: boolean;
  onEdit: (activity: Activity) => void;
  onDelete: (activity: Activity) => void;
  onToggleDone: (activity: Activity, done: boolean) => void;
}) {
  const Icon = ACTIVITY_ICONS[entry.kind];
  const doneId = `done-${entry.id}`;
  return (
    <li className={entry.is_system ? `${styles.entry} ${styles.system}` : styles.entry}>
      <span className={styles.icon} style={ACTIVITY_TINTS[entry.kind]}>
        <Icon size={16} aria-hidden />
        <span className="visually-hidden">{ACTIVITY_LABELS[entry.kind]}</span>
      </span>
      <div className={styles.body}>
        <p className={styles.description}>{entry.description}</p>
        <EntrySource
          link={
            showDealLink &&
            entry.deal && (
              <Link to={`/deals/${entry.deal.id}`} className={styles.link}>
                <Briefcase size={14} aria-hidden />
                {entry.deal.name}
              </Link>
            )
          }
          addedBy={entry.created_by}
        />
        {entry.follow_up_date && (
          <div className={styles.followUp}>
            <span className="muted">
              Follow up <span className="mono">{formatShortDate(entry.follow_up_date)}</span>
            </span>
            <DoneCheckbox
              id={doneId}
              checked={entry.follow_up_done}
              onChange={(done) => onToggleDone(entry, done)}
            />
          </div>
        )}
      </div>
      <div className={styles.side}>
        <time
          dateTime={entry.occurred_at}
          className={styles.time}
          title={formatDateTime(entry.occurred_at)}
        >
          <span>{timeAgo(entry.occurred_at)}</span>
          <span className={styles.exact}>{formatDateTime(entry.occurred_at)}</span>
        </time>
        {!entry.is_system && (
          <RowMenu
            name={`${ACTIVITY_LABELS[entry.kind].toLowerCase()} from ${formatShortDate(entry.occurred_at.slice(0, 10))}`}
            onEdit={() => onEdit(entry)}
            onDelete={() => onDelete(entry)}
          />
        )}
      </div>
    </li>
  );
}

/**
 * Under an entry's description: the record it belongs to, linked, then " · " and who added
 * the entry, or the name alone. Sample entries have no one, so no name (ACT-2, DASH-5, WHO-1).
 */
export function EntrySource({ link, addedBy }: { link: ReactNode; addedBy: PersonRef | null }) {
  if (!link && !addedBy) return null;
  return (
    <div className={styles.source}>
      {link}
      {link && addedBy && (
        <>
          {" "}
          <span aria-hidden="true">·</span>{" "}
        </>
      )}
      {addedBy && <span className={styles.addedBy}>{addedBy.name}</span>}
    </div>
  );
}

/** A record page's timeline panel, with Log activity, editing, deleting and Done (CON-3, DEAL-3). */
export function TimelinePanel({
  entries,
  parent,
  showDealLinks,
  error,
  onRetry,
}: {
  entries: Activity[] | undefined;
  parent: ActivityParent;
  showDealLinks?: boolean;
  /** Why the timeline couldn't load, if it couldn't. */
  error?: unknown;
  onRetry?: () => void;
}) {
  const [editing, setEditing] = useState<Activity | null | "new">(null);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);
  const toggleDone = useToggleDone();
  const remove = useDelete("activities");

  return (
    <Panel
      title="Timeline"
      actions={
        <Button variant="secondary" icon={Plus} onClick={() => setEditing("new")}>
          Log activity
        </Button>
      }
    >
      {!entries ? (
        error ? (
          <div role="alert" className={styles.loadError}>
            <p>Couldn't load the timeline.</p>
            {onRetry && (
              <Button variant="secondary" onClick={onRetry}>
                Try again
              </Button>
            )}
          </div>
        ) : (
          <p className="muted">Loading the timeline.</p>
        )
      ) : (
        <Timeline
          entries={entries}
          showDealLinks={showDealLinks}
          onLog={() => setEditing("new")}
          onEdit={setEditing}
          onDelete={(activity) =>
            setDeleting({
              kind: "activity",
              id: activity.id,
              activityKind: activity.kind,
              occurredAt: activity.occurred_at,
            })
          }
          onToggleDone={toggleDone}
        />
      )}
      <ActivityDialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        parent={parent}
        activity={editing === "new" ? null : editing}
      />
      <ConfirmDeleteDialog
        target={deleting}
        onClose={() => setDeleting(null)}
        failureMessage="Couldn't delete the activity. Try again."
        onConfirm={async (target) => {
          await remove.mutateAsync(target.id);
          toast.success("Activity deleted");
        }}
      />
    </Panel>
  );
}
