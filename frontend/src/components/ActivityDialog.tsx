import * as RadioGroup from "@radix-ui/react-radio-group";
import { Controller } from "react-hook-form";
import { toast } from "sonner";
import { api } from "../api/client";
import { useSave } from "../api/queries";
import type { Activity, UserActivityKind } from "../api/types";
import { toLocalInput } from "../lib/dates";
import { changedBody, emptyToNull } from "../lib/forms";
import { activitySchema, type ActivityValues } from "../lib/validation";
import { ACTIVITY_ICONS } from "./activityIcons";
import styles from "./ActivityDialog.module.css";
import dialogStyles from "./Dialog.module.css";
import { Field, fieldAria, TextArea, TextInput } from "./Field";
import { FormDialog } from "./FormDialog";

export type ActivityParent = { contact_id: number } | { deal_id: number };

const KINDS: Array<{ value: UserActivityKind; label: string }> = [
  { value: "note", label: "Note" },
  { value: "call", label: "Call" },
  { value: "email", label: "Email" },
];

interface ActivityDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  parent: ActivityParent;
  /** The activity to edit; a new one when absent. */
  activity?: Activity | null;
}

/** "Log activity": type, description, when it happened and an optional follow-up (ACT-1). */
export function ActivityDialog({ open, onOpenChange, parent, activity }: ActivityDialogProps) {
  const save = useSave((body: Record<string, unknown>) =>
    activity
      ? api.patch<Activity>(`/activities/${activity.id}`, body)
      : api.post<Activity>("/activities", body),
  );
  const defaults: ActivityValues = {
    kind: (activity?.kind as UserActivityKind) ?? "note",
    description: activity?.description ?? "",
    occurred_at: toLocalInput(activity ? new Date(activity.occurred_at) : new Date()),
    follow_up_date: activity?.follow_up_date ?? "",
  };

  return (
    <FormDialog<ActivityValues>
      open={open}
      onOpenChange={onOpenChange}
      title={activity ? "Edit activity" : "Log activity"}
      submitLabel={activity ? "Save activity" : "Log activity"}
      schema={activitySchema}
      defaultValues={defaults}
      failureMessage="Couldn't save the activity. Try again."
      onSubmit={async (values, changed) => {
        const body = {
          kind: values.kind,
          description: values.description,
          occurred_at: values.occurred_at,
          follow_up_date: emptyToNull(values.follow_up_date),
        };
        await save.mutateAsync(
          activity ? changedBody(body, changed as string[]) : { ...body, ...parent },
        );
        toast.success(activity ? "Activity saved" : "Activity logged");
      }}
    >
      {({ register, control, formState: { errors } }) => (
        <>
          <Field id="activity-kind" label="Type" required asGroup error={errors.kind?.message}>
            <Controller
              control={control}
              name="kind"
              render={({ field }) => (
                <RadioGroup.Root
                  className={styles.kinds}
                  value={field.value}
                  onValueChange={field.onChange}
                  aria-labelledby="activity-kind-label"
                  orientation="horizontal"
                >
                  {KINDS.map((kind) => {
                    const Icon = ACTIVITY_ICONS[kind.value];
                    return (
                      <RadioGroup.Item key={kind.value} value={kind.value} className={styles.kind}>
                        <Icon size={16} aria-hidden />
                        {kind.label}
                      </RadioGroup.Item>
                    );
                  })}
                </RadioGroup.Root>
              )}
            />
          </Field>
          <Field
            id="activity-description"
            label="Description"
            required
            error={errors.description?.message}
          >
            <TextArea
              {...register("description")}
              {...fieldAria("activity-description", errors.description?.message)}
            />
          </Field>
          <div className={dialogStyles.row}>
            <Field
              id="activity-when"
              label="When it happened"
              required
              error={errors.occurred_at?.message}
            >
              <TextInput
                type="datetime-local"
                {...register("occurred_at")}
                {...fieldAria("activity-when", errors.occurred_at?.message)}
              />
            </Field>
            <Field
              id="activity-follow-up"
              label="Follow-up date"
              error={errors.follow_up_date?.message}
            >
              <TextInput
                type="date"
                {...register("follow_up_date")}
                {...fieldAria("activity-follow-up", errors.follow_up_date?.message)}
              />
            </Field>
          </div>
        </>
      )}
    </FormDialog>
  );
}
