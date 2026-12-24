import type { Authored } from "../api/types";
import { formatShortDate } from "../lib/dates";
import styles from "./WhoAdded.module.css";

/**
 * Who added a record and who last changed it, at the end of its details (WHO-1, WHO-2).
 * The sample data has no one recorded, so it shows "Added on …" with no name.
 * Adding a record sets both people and both times alike, so "Last changed" shows only
 * once someone has changed it since: a later time, or another person.
 */
export function WhoAdded({ record }: { record: Authored }) {
  const added = formatShortDate(record.created_at);
  const { created_by: addedBy, updated_by: by } = record;
  const changedBy =
    by && (record.updated_at !== record.created_at || by.id !== addedBy?.id) ? by : null;
  return (
    <div className={styles.who}>
      <p>{addedBy ? `Added by ${addedBy.name} on ${added}` : `Added on ${added}`}</p>
      {changedBy && (
        <p>{`Last changed by ${changedBy.name} on ${formatShortDate(record.updated_at)}`}</p>
      )}
    </div>
  );
}
