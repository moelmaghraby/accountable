import { useMemo, useRef } from "react";
import { Controller, useWatch, type UseFormReturn } from "react-hook-form";
import { toast } from "sonner";
import { api } from "../../api/client";
import { useContacts, useOrganizations, useSave } from "../../api/queries";
import type { Deal } from "../../api/types";
import dialogStyles from "../../components/Dialog.module.css";
import { Field, fieldAria, MoneyInput, PercentInput, TextInput } from "../../components/Field";
import { FormDialog } from "../../components/FormDialog";
import { RecordPicker } from "../../components/RecordPicker";
import selectStyles from "../../components/Select.module.css";
import { toISODate } from "../../lib/dates";
import { changedBody, emptyToNull } from "../../lib/forms";
import { centsToInput, parseDollars } from "../../lib/money";
import { usualProbability } from "../../lib/rules";
import { CLOSED_STAGES, STAGE_INFO, STAGES, type Stage } from "../../lib/stages";
import { dealSchema, type DealValues } from "../../lib/validation";

type NewDealFields = {
  stage?: Stage;
  organization_id?: number | null;
  main_contact_id?: number | null;
};

interface DealFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deal?: Deal | null;
  /** Fields to fill in on a new deal, such as the stage from a board column. */
  initial?: NewDealFields;
  onSaved?: (deal: Deal) => void;
}

/** RULE-3: a Won or Lost deal without a close date is dated today. */
function closeDateFor(stage: Stage) {
  return CLOSED_STAGES.includes(stage) ? toISODate(new Date()) : "";
}

function savedDealValues(deal: Deal): DealValues {
  return {
    name: deal.name,
    organization_id: deal.organization_id,
    main_contact_id: deal.main_contact_id,
    stage: deal.stage,
    value: centsToInput(deal.value_cents),
    probability: String(deal.probability),
    close_date: deal.close_date ?? closeDateFor(deal.stage),
  };
}

function newDealValues(initial: NewDealFields | undefined): DealValues {
  const stage = initial?.stage ?? "new";
  return {
    name: "",
    organization_id: initial?.organization_id ?? null,
    main_contact_id: initial?.main_contact_id ?? null,
    stage,
    value: "",
    probability: String(usualProbability(stage)),
    close_date: closeDateFor(stage),
  };
}

export function DealForm({ open, onOpenChange, deal, initial, onSaved }: DealFormProps) {
  const organizations = useOrganizations();
  const contacts = useContacts();
  const save = useSave((body: Record<string, unknown>) =>
    deal ? api.patch<Deal>(`/deals/${deal.id}`, body) : api.post<Deal>("/deals", body),
  );
  const contactOptions = useMemo(() => contacts.data ?? [], [contacts.data]);

  return (
    <FormDialog<DealValues>
      open={open}
      onOpenChange={onOpenChange}
      title={deal ? "Edit deal" : "New deal"}
      submitLabel="Save deal"
      schema={dealSchema}
      defaultValues={deal ? savedDealValues(deal) : newDealValues(initial)}
      failureMessage="Couldn't save the deal. Try again."
      fieldMap={{ value_cents: "value" }}
      onSubmit={async (values, changed) => {
        const body = {
          name: values.name,
          organization_id: values.organization_id,
          main_contact_id: values.main_contact_id,
          stage: values.stage as Stage,
          value_cents: parseDollars(values.value)!,
          probability: Number(values.probability),
          close_date: emptyToNull(values.close_date),
        };
        // A stage change sends the probability and close date shown, even if they look
        // unchanged: otherwise the backend fills in the stage's own (RULE-2, RULE-3).
        const sent: string[] = changed.includes("stage")
          ? [...changed, "probability", "close_date"]
          : changed;
        const saved = await save.mutateAsync(
          deal ? changedBody(body, sent, { value: "value_cents" }) : body,
        );
        toast.success("Deal saved");
        onSaved?.(saved);
      }}
    >
      {(form) => (
        <DealFields
          form={form}
          organizations={organizations.data ?? []}
          contacts={contactOptions}
        />
      )}
    </FormDialog>
  );
}

function DealFields({
  form,
  organizations,
  contacts,
}: {
  form: UseFormReturn<DealValues>;
  organizations: Array<{ id: number; name: string }>;
  contacts: Array<{ id: number; name: string; organization_id: number | null }>;
}) {
  const {
    register,
    control,
    setValue,
    getValues,
    formState: { errors, defaultValues },
  } = form;
  // The close date this form filled in when the stage was set to Won or Lost, if any.
  const filledCloseDate = useRef<string | null>(null);
  const organizationId = useWatch({ control, name: "organization_id" });
  const stage = useWatch({ control, name: "stage" }) as Stage;
  const organizationName = organizations.find((o) => o.id === organizationId)?.name;
  // DEAL-4: the chosen organization's contacts come first in the main contact field.
  const preferredIds = useMemo(
    () =>
      organizationId
        ? contacts.filter((c) => c.organization_id === organizationId).map((c) => c.id)
        : [],
    [contacts, organizationId],
  );
  const stageField = register("stage");

  return (
    <>
      <Field id="deal-name" label="Name" required error={errors.name?.message}>
        <TextInput
          {...register("name")}
          {...fieldAria("deal-name", errors.name?.message)}
          autoComplete="off"
        />
      </Field>
      <div className={dialogStyles.row}>
        <Field id="deal-org" label="Organization" error={errors.organization_id?.message}>
          <Controller
            control={control}
            name="organization_id"
            render={({ field }) => (
              <RecordPicker
                ref={field.ref}
                id="deal-org"
                noun="organization"
                value={field.value ?? null}
                onChange={field.onChange}
                onBlur={field.onBlur}
                options={organizations}
                invalid={!!errors.organization_id}
                describedBy={errors.organization_id ? "deal-org-error" : undefined}
              />
            )}
          />
        </Field>
        <Field id="deal-contact" label="Main contact" error={errors.main_contact_id?.message}>
          <Controller
            control={control}
            name="main_contact_id"
            render={({ field }) => (
              <RecordPicker
                ref={field.ref}
                id="deal-contact"
                noun="contact"
                value={field.value ?? null}
                onChange={field.onChange}
                onBlur={field.onBlur}
                options={contacts}
                preferred={
                  organizationName
                    ? { label: `Contacts at ${organizationName}`, ids: preferredIds }
                    : undefined
                }
                othersLabel="Other contacts"
                invalid={!!errors.main_contact_id}
                describedBy={errors.main_contact_id ? "deal-contact-error" : undefined}
              />
            )}
          />
        </Field>
      </div>
      <div className={dialogStyles.row}>
        <Field id="deal-stage" label="Stage" required error={errors.stage?.message}>
          <select
            className={selectStyles.select}
            {...stageField}
            {...fieldAria("deal-stage", errors.stage?.message)}
            onChange={(event) => {
              void stageField.onChange(event);
              const next = event.target.value as Stage;
              // DEAL-4: choosing a stage fills in its probability, which can then be changed.
              setValue("probability", String(usualProbability(next)), {
                shouldDirty: true,
                shouldValidate: true,
              });
              // RULE-3: closing dates the deal today; it can be changed before saving.
              if (
                CLOSED_STAGES.includes(next) &&
                (!getValues("close_date") || !CLOSED_STAGES.includes(stage))
              ) {
                filledCloseDate.current = toISODate(new Date());
                setValue("close_date", filledCloseDate.current, {
                  shouldDirty: true,
                  shouldValidate: true,
                });
              } else if (!CLOSED_STAGES.includes(next) && filledCloseDate.current !== null) {
                // Going back to an open stage undoes the date filled in above, if it wasn't edited.
                if (getValues("close_date") === filledCloseDate.current) {
                  setValue("close_date", defaultValues?.close_date ?? "", {
                    shouldDirty: true,
                    shouldValidate: true,
                  });
                }
                filledCloseDate.current = null;
              }
            }}
          >
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {STAGE_INFO[s].label}
              </option>
            ))}
          </select>
        </Field>
        <Field id="deal-value" label="Value" required error={errors.value?.message}>
          <MoneyInput
            {...register("value")}
            {...fieldAria("deal-value", errors.value?.message)}
            placeholder="0"
          />
        </Field>
      </div>
      <div className={dialogStyles.row}>
        <Field
          id="deal-probability"
          label="Probability"
          required
          error={errors.probability?.message}
        >
          <PercentInput
            {...register("probability")}
            {...fieldAria("deal-probability", errors.probability?.message)}
          />
        </Field>
        <Field
          id="deal-close"
          label="Close date"
          required={CLOSED_STAGES.includes(stage)}
          error={errors.close_date?.message}
        >
          <TextInput
            type="date"
            {...register("close_date")}
            {...fieldAria("deal-close", errors.close_date?.message)}
          />
        </Field>
      </div>
    </>
  );
}
