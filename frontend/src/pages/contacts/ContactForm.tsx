import { Controller } from "react-hook-form";
import { toast } from "sonner";
import { api } from "../../api/client";
import { useOrganizations, useSave } from "../../api/queries";
import type { Contact } from "../../api/types";
import { Field, fieldAria, TextInput } from "../../components/Field";
import { FormDialog } from "../../components/FormDialog";
import { RecordPicker } from "../../components/RecordPicker";
import { changedBody, emptyToNull } from "../../lib/forms";
import { STATUS_INFO, STATUSES, type Status } from "../../lib/stages";
import { contactSchema, type ContactValues } from "../../lib/validation";
import dialogStyles from "../../components/Dialog.module.css";
import selectStyles from "../../components/Select.module.css";

interface ContactFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contact?: Contact | null;
  /** Fields to fill in on a new contact, such as the organization. */
  initial?: Partial<ContactValues>;
  onSaved?: (contact: Contact) => void;
}

function savedContactValues(contact: Contact): ContactValues {
  return {
    name: contact.name,
    email: contact.email ?? "",
    phone: contact.phone ?? "",
    job_title: contact.job_title ?? "",
    organization_id: contact.organization_id,
    status: contact.status,
  };
}

function newContactValues(initial: Partial<ContactValues> | undefined): ContactValues {
  return {
    name: "",
    email: "",
    phone: "",
    job_title: "",
    organization_id: initial?.organization_id ?? null,
    status: initial?.status ?? "lead", // CON-1: a new contact starts as a lead
  };
}

export function ContactForm({ open, onOpenChange, contact, initial, onSaved }: ContactFormProps) {
  const organizations = useOrganizations();
  const save = useSave((body: Record<string, unknown>) =>
    contact
      ? api.patch<Contact>(`/contacts/${contact.id}`, body)
      : api.post<Contact>("/contacts", body),
  );

  return (
    <FormDialog<ContactValues>
      open={open}
      onOpenChange={onOpenChange}
      title={contact ? "Edit contact" : "New contact"}
      submitLabel="Save contact"
      schema={contactSchema}
      defaultValues={contact ? savedContactValues(contact) : newContactValues(initial)}
      failureMessage="Couldn't save the contact. Try again."
      onSubmit={async (values, changed) => {
        const body = {
          name: values.name,
          email: emptyToNull(values.email),
          phone: emptyToNull(values.phone),
          job_title: emptyToNull(values.job_title),
          organization_id: values.organization_id,
          status: values.status as Status,
        };
        const saved = await save.mutateAsync(
          contact ? changedBody(body, changed as string[]) : body,
        );
        toast.success("Contact saved");
        onSaved?.(saved);
      }}
    >
      {({ register, control, formState: { errors } }) => (
        <>
          <Field id="contact-name" label="Name" required error={errors.name?.message}>
            <TextInput
              {...register("name")}
              {...fieldAria("contact-name", errors.name?.message)}
              autoComplete="off"
            />
          </Field>
          <div className={dialogStyles.row}>
            <Field id="contact-email" label="Email" error={errors.email?.message}>
              <TextInput
                {...register("email")}
                {...fieldAria("contact-email", errors.email?.message)}
                type="email"
                autoComplete="off"
              />
            </Field>
            <Field id="contact-phone" label="Phone" error={errors.phone?.message}>
              <TextInput
                {...register("phone")}
                {...fieldAria("contact-phone", errors.phone?.message)}
                autoComplete="off"
              />
            </Field>
          </div>
          <Field id="contact-job" label="Job title" error={errors.job_title?.message}>
            <TextInput
              {...register("job_title")}
              {...fieldAria("contact-job", errors.job_title?.message)}
              autoComplete="off"
            />
          </Field>
          <div className={dialogStyles.row}>
            <Field id="contact-org" label="Organization" error={errors.organization_id?.message}>
              <Controller
                control={control}
                name="organization_id"
                render={({ field }) => (
                  <RecordPicker
                    ref={field.ref}
                    id="contact-org"
                    noun="organization"
                    value={field.value ?? null}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    options={organizations.data ?? []}
                    invalid={!!errors.organization_id}
                    describedBy={errors.organization_id ? "contact-org-error" : undefined}
                  />
                )}
              />
            </Field>
            <Field id="contact-status" label="Status" required error={errors.status?.message}>
              <select
                className={selectStyles.select}
                {...register("status")}
                {...fieldAria("contact-status", errors.status?.message)}
              >
                {STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {STATUS_INFO[status].label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </>
      )}
    </FormDialog>
  );
}
