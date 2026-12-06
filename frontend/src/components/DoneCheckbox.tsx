import * as Checkbox from "@radix-ui/react-checkbox";
import { Check } from "lucide-react";
import { useRef } from "react";
import { toast } from "sonner";
import { api } from "../api/client";
import { useSave } from "../api/queries";
import type { Activity } from "../api/types";
import styles from "./DoneCheckbox.module.css";

/** A follow-up's "Done" checkbox, with its label beside it or, in a list, read out only. */
export function DoneCheckbox({
  id,
  checked,
  onChange,
  label = "Done",
  hideLabel = false,
}: {
  id: string;
  checked: boolean;
  onChange: (done: boolean) => void;
  label?: string;
  hideLabel?: boolean;
}) {
  return (
    <span className={styles.done}>
      <Checkbox.Root
        id={id}
        className={styles.checkbox}
        checked={checked}
        onCheckedChange={(value) => onChange(value === true)}
        aria-label={hideLabel ? label : undefined}
      >
        <Checkbox.Indicator>
          <Check size={14} strokeWidth={3} aria-hidden />
        </Checkbox.Indicator>
      </Checkbox.Root>
      {!hideLabel && <label htmlFor={id}>{label}</label>}
    </span>
  );
}

/** Ticking Done saves straight away and refreshes the timelines and the dashboard (ACT-4). */
export function useToggleDone() {
  const save = useSave(({ id, done }: { id: number; done: boolean }) =>
    api.patch<Activity>(`/activities/${id}`, { follow_up_done: done }),
  );
  // The box only changes once the refresh lands, so a click before then would send the
  // same value again. A request already sent and not yet shown is ignored.
  const requested = useRef(new Map<number, boolean>());
  return (activity: Activity, done: boolean) => {
    if (requested.current.get(activity.id) === done && activity.follow_up_done !== done) return;
    requested.current.set(activity.id, done);
    // mutateAsync, not mutate: mutate's callbacks only run for the latest call, and each
    // call here needs its own message and clean-up.
    void save.mutateAsync({ id: activity.id, done }).then(
      () => toast.success(done ? "Follow-up marked done" : "Follow-up marked not done"),
      () => {
        requested.current.delete(activity.id);
        toast.error("Couldn't save the follow-up. Try again.");
      },
    );
  };
}

