import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { useState } from "react";
import { toast } from "sonner";
import { useDeleteImpact } from "../api/queries";
import type { ContactImpact, DealImpact, OrganizationImpact } from "../api/types";
import { formatShortDate } from "../lib/dates";
import { Button } from "./Button";
import styles from "./Dialog.module.css";
import { useReturnFocus } from "./returnFocus";

export type DeleteTarget =
  | { kind: "organization"; id: number; name: string }
  | { kind: "contact"; id: number; name: string }
  | { kind: "deal"; id: number; name: string }
  | { kind: "activity"; id: number; activityKind: string; occurredAt: string };

type Impact = Partial<OrganizationImpact & ContactImpact & DealImpact>;

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

const ACTIVITY_NOUNS: Record<string, string> = { call: "call", email: "email", note: "note" };

/** The DEL-1 question and what happens to linked records, leaving out counts of zero. */
export function deleteMessage(
  target: DeleteTarget,
  impact: Impact | undefined,
): { title: string; description: string } {
  if (target.kind === "activity") {
    const noun = ACTIVITY_NOUNS[target.activityKind] ?? "activity";
    return {
      title: `Delete this ${noun} from ${formatShortDate(target.occurredAt.slice(0, 10))}?`,
      description: "",
    };
  }
  const title = `Delete ${target.name}?`;
  if (!impact) return { title, description: "" };
  const parts: string[] = [];
  if (target.kind === "organization") {
    const linked = [
      impact.contacts ? plural(impact.contacts, "contact", "contacts") : "",
      impact.deals ? plural(impact.deals, "deal", "deals") : "",
    ].filter(Boolean);
    if (linked.length)
      parts.push(`Its ${linked.join(" and ")} will be kept, no longer linked to an organization.`);
  } else if (target.kind === "contact") {
    if (impact.activities) {
      parts.push(
        `This contact's ${plural(impact.activities, "activity", "activities")} will be deleted.`,
      );
    }
    if (impact.deals) {
      const deals =
        impact.deals === 1 ? "The 1 deal where they're" : `The ${impact.deals} deals where they're`;
      parts.push(`${deals} the main contact will be kept, with no main contact.`);
    }
  } else if (impact.activities) {
    parts.push(
      `Its ${plural(impact.activities, "activity", "activities")}, including stage changes, will be deleted.`,
    );
  }
  return { title, description: parts.join(" ") };
}

const IMPACT_PATHS = {
  organization: "/organizations",
  contact: "/contacts",
  deal: "/deals",
} as const;
const BUTTON_LABELS = {
  organization: "Delete organization",
  contact: "Delete contact",
  deal: "Delete deal",
  activity: "Delete activity",
} as const;

function impactPathFor(target: DeleteTarget | null): string | null {
  return target && target.kind !== "activity"
    ? `${IMPACT_PATHS[target.kind]}/${target.id}/delete-impact`
    : null;
}

/** Loads what deleting the target would do to linked records. Activities have none. */
function useImpactCheck(target: DeleteTarget | null) {
  const path = impactPathFor(target);
  const impact = useDeleteImpact<Impact>(path);
  return {
    impact: impact.data,
    waiting: path !== null && impact.isPending,
    // DEL-1: the counts must be shown before a delete, so a failed check blocks it.
    failed: path !== null && impact.data === undefined && impact.isError,
    retry: () => impact.refetch(),
  };
}

function statusText(waiting: boolean, checkFailed: boolean, description: string) {
  if (waiting) return "Checking linked records.";
  if (checkFailed)
    return "Couldn't check what's linked to this record, so it can't be deleted yet.";
  return description || "This can't be undone.";
}

interface ConfirmDeleteDialogProps {
  target: DeleteTarget | null;
  onClose: () => void;
  /** Delete the record. The dialog shows `failureMessage` if this throws. */
  onConfirm: (target: DeleteTarget) => Promise<void>;
  failureMessage: string;
}

/** Delete always asks first, with counts of what happens to linked records (DEL-1). */
export function ConfirmDeleteDialog({
  target,
  onClose,
  onConfirm,
  failureMessage,
}: ConfirmDeleteDialogProps) {
  const open = target !== null;
  const onCloseAutoFocus = useReturnFocus(open);
  const { impact, waiting, failed: checkFailed, retry } = useImpactCheck(target);
  const [deleting, setDeleting] = useState(false);
  const message = target ? deleteMessage(target, impact) : { title: "", description: "" };

  async function confirm() {
    if (!target || deleting || waiting || checkFailed) return;
    setDeleting(true);
    try {
      await onConfirm(target);
      onClose();
    } catch {
      toast.error(failureMessage);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <AlertDialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={styles.overlay} />
        <AlertDialog.Content
          className={`${styles.content} ${styles.confirm}`}
          onCloseAutoFocus={onCloseAutoFocus}
        >
          <AlertDialog.Title className={styles.title}>{message.title}</AlertDialog.Title>
          <AlertDialog.Description
            className={message.description || checkFailed ? styles.description : "visually-hidden"}
            role={checkFailed ? "alert" : undefined}
          >
            {statusText(waiting, checkFailed, message.description)}
          </AlertDialog.Description>
          <div className={styles.footer}>
            {checkFailed && (
              <Button variant="secondary" onClick={retry}>
                Try again
              </Button>
            )}
            <AlertDialog.Cancel asChild>
              <Button variant="secondary">Cancel</Button>
            </AlertDialog.Cancel>
            {/* aria-disabled, not disabled, so it stays in the tab order while the counts load. */}
            <Button
              variant="destructive"
              onClick={confirm}
              aria-disabled={deleting || waiting || checkFailed}
            >
              {target ? BUTTON_LABELS[target.kind] : "Delete"}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
