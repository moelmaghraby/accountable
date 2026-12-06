import { useMemo } from "react";
import { toast } from "sonner";
import { api } from "../../api/client";
import { useOrganizations, useSave } from "../../api/queries";
import type { Organization } from "../../api/types";
import { Field, fieldAria, TextArea, TextInput } from "../../components/Field";
import { FormDialog } from "../../components/FormDialog";
import { changedBody, emptyToNull } from "../../lib/forms";
import { organizationSchema, type OrganizationValues } from "../../lib/validation";

interface OrganizationFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The organization to edit; a new one when absent. */
  organization?: Organization | null;
  onSaved?: (organization: Organization) => void;
}

export function OrganizationForm({
  open,
  onOpenChange,
  organization,
  onSaved,
}: OrganizationFormProps) {
  const organizations = useOrganizations();
  const save = useSave((body: Record<string, unknown>) =>
    organization
      ? api.patch<Organization>(`/organizations/${organization.id}`, body)
      : api.post<Organization>("/organizations", body),
  );
  const industries = useMemo(
    () =>
      [
        ...new Set(
          (organizations.data ?? []).map((o) => o.industry).filter((i): i is string => !!i),
        ),
      ].sort((a, b) => a.localeCompare(b)),
    [organizations.data],
  );

  const defaults: OrganizationValues = {
    name: organization?.name ?? "",
    website: organization?.website ?? "",
    industry: organization?.industry ?? "",
    notes: organization?.notes ?? "",
  };

  return (
    <FormDialog<OrganizationValues>
      open={open}
      onOpenChange={onOpenChange}
      title={organization ? "Edit organization" : "New organization"}
      submitLabel="Save organization"
      schema={organizationSchema}
      defaultValues={defaults}
      failureMessage="Couldn't save the organization. Try again."
      onSubmit={async (values, changed) => {
        const body = {
          name: values.name,
          website: emptyToNull(values.website),
          industry: emptyToNull(values.industry),
          notes: emptyToNull(values.notes),
        };
        const saved = await save.mutateAsync(
          organization ? changedBody(body, changed as string[]) : body,
        );
        toast.success("Organization saved");
        onSaved?.(saved);
      }}
    >
      {({ register, formState: { errors } }) => (
        <>
          <Field id="org-name" label="Name" required error={errors.name?.message}>
            <TextInput
              {...register("name")}
              {...fieldAria("org-name", errors.name?.message)}
              autoComplete="off"
            />
          </Field>
          <Field id="org-website" label="Website" error={errors.website?.message}>
            <TextInput
              {...register("website")}
              {...fieldAria("org-website", errors.website?.message)}
              placeholder="company.com"
              autoComplete="off"
            />
          </Field>
          <Field id="org-industry" label="Industry" error={errors.industry?.message}>
            <TextInput
              {...register("industry")}
              {...fieldAria("org-industry", errors.industry?.message)}
              list="industries"
              autoComplete="off"
            />
            <datalist id="industries">
              {industries.map((industry) => (
                <option key={industry} value={industry} />
              ))}
            </datalist>
          </Field>
          <Field id="org-notes" label="Notes" error={errors.notes?.message}>
            <TextArea {...register("notes")} {...fieldAria("org-notes", errors.notes?.message)} />
          </Field>
        </>
      )}
    </FormDialog>
  );
}
