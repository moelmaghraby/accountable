import { zodResolver } from "@hookform/resolvers/zod";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useState, type ReactNode } from "react";
import {
  useForm,
  type DefaultValues,
  type FieldValues,
  type Path,
  type UseFormReturn,
} from "react-hook-form";
import { toast } from "sonner";
import type { ZodType } from "zod";
import { ApiError } from "../api/client";
import { Button } from "./Button";
import styles from "./Dialog.module.css";
import { useReturnFocus } from "./returnFocus";

export interface FormDialogProps<V extends FieldValues> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  submitLabel: string;
  schema: ZodType<V, V>;
  defaultValues: V;
  /** Save the form. `changed` lists the fields the user changed, so an edit sends only those. */
  onSubmit: (values: V, changed: Array<keyof V>) => Promise<void>;
  /** "Couldn't save the deal. Try again." */
  failureMessage: string;
  /** Backend field names that differ from the form's, such as value_cents → value. */
  fieldMap?: Record<string, Path<V>>;
  children: (form: UseFormReturn<V>) => ReactNode;
}

/** Add and edit forms in a dialog (FORM-1, FORM-2). */
export function FormDialog<V extends FieldValues>(props: FormDialogProps<V>) {
  const onCloseAutoFocus = useReturnFocus(props.open);
  return (
    <Dialog.Root open={props.open} onOpenChange={props.onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        {props.open && <FormBody {...props} onCloseAutoFocus={onCloseAutoFocus} />}
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function FormBody<V extends FieldValues>({
  onOpenChange,
  title,
  submitLabel,
  schema,
  defaultValues,
  onSubmit,
  failureMessage,
  fieldMap = {},
  children,
  onCloseAutoFocus,
}: FormDialogProps<V> & { onCloseAutoFocus: (event: Event) => void }) {
  const form = useForm<V>({
    resolver: zodResolver(schema as never) as never,
    defaultValues: defaultValues as DefaultValues<V>,
    mode: "onTouched",
  });
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  // Read during render so React Hook Form keeps these up to date.
  const { isDirty, dirtyFields } = form.formState;

  function requestClose(event?: Event) {
    if (isDirty) {
      event?.preventDefault();
      setConfirmingDiscard(true);
    } else if (!event) {
      onOpenChange(false);
    }
  }

  const submit = form.handleSubmit(async (values) => {
    setFormError(null);
    const dirty = dirtyFields as Record<string, unknown>;
    const changed = Object.keys(dirty).filter((key) => dirty[key]) as Array<keyof V>;
    try {
      await onSubmit(values, changed);
      onOpenChange(false);
    } catch (error) {
      if (error instanceof ApiError && error.status === 422) {
        // Focus moves once, to the first invalid field: moving it field by field would blur
        // each one, and the blur check would clear the server's message.
        const order = Object.keys(defaultValues);
        const invalid: string[] = [];
        for (const [field, message] of Object.entries(error.fieldErrors)) {
          const name = fieldMap[field] ?? field;
          if (order.includes(name)) {
            form.setError(name as Path<V>, { type: "server", message });
            invalid.push(name);
          } else setFormError(message);
        }
        const first = order.find((name) => invalid.includes(name));
        if (first) form.setFocus(first as Path<V>);
      } else {
        toast.error(failureMessage);
      }
    }
  });

  return (
    <Dialog.Content
      className={`${styles.content} ${styles.form}`}
      aria-describedby={undefined}
      onEscapeKeyDown={requestClose}
      onPointerDownOutside={requestClose}
      onCloseAutoFocus={onCloseAutoFocus}
    >
      <Dialog.Title className={styles.title}>{title}</Dialog.Title>
      <form onSubmit={submit} noValidate className={styles.body}>
        {formError && (
          <p className={styles.formError} role="alert">
            {formError}
          </p>
        )}
        {children(form)}
        <div className={styles.footer}>
          <Button variant="secondary" onClick={() => requestClose()}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" disabled={form.formState.isSubmitting}>
            {submitLabel}
          </Button>
        </div>
      </form>
      <button
        type="button"
        className={styles.close}
        aria-label="Close"
        onClick={() => requestClose()}
      >
        <X size={18} aria-hidden />
      </button>

      <AlertDialog.Root open={confirmingDiscard} onOpenChange={setConfirmingDiscard}>
        <AlertDialog.Portal>
          <AlertDialog.Overlay className={styles.overlay} />
          <AlertDialog.Content
            className={`${styles.content} ${styles.confirm}`}
            aria-describedby={undefined}
          >
            <AlertDialog.Title className={styles.title}>Discard your changes?</AlertDialog.Title>
            <div className={styles.footer}>
              <AlertDialog.Cancel asChild>
                <Button variant="secondary">Keep editing</Button>
              </AlertDialog.Cancel>
              <AlertDialog.Action asChild>
                <Button variant="destructive" onClick={() => onOpenChange(false)}>
                  Discard changes
                </Button>
              </AlertDialog.Action>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </Dialog.Content>
  );
}
