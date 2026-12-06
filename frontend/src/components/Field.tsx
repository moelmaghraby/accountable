import type { InputHTMLAttributes, ReactNode, Ref, TextareaHTMLAttributes } from "react";
import styles from "./Field.module.css";

interface FieldProps {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
  /** For controls that aren't labelled by `<label for>`, such as radio groups. */
  asGroup?: boolean;
}

/** A label, a control and the message under it (FORM-2). */
export function Field({ id, label, required, error, hint, children, asGroup }: FieldProps) {
  const labelContent = (
    <>
      {label}
      {required && <span className={styles.required}>Required</span>}
    </>
  );
  return (
    <div className={styles.field}>
      {asGroup ? (
        <span id={`${id}-label`} className={styles.label}>
          {labelContent}
        </span>
      ) : (
        <label id={`${id}-label`} htmlFor={id} className={styles.label}>
          {labelContent}
        </label>
      )}
      {children}
      {hint && !error && <p className={styles.hint}>{hint}</p>}
      {error && (
        <p id={`${id}-error`} className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}

/** aria props for a control in a Field with this id. */
export function fieldAria(id: string, error?: string) {
  return {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : undefined,
  };
}

export function TextInput({
  ref,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) {
  return (
    <input ref={ref} className={[styles.input, className].filter(Boolean).join(" ")} {...props} />
  );
}

export function TextArea({
  ref,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { ref?: Ref<HTMLTextAreaElement> }) {
  return (
    <textarea ref={ref} className={`${styles.input} ${styles.textarea}`} rows={4} {...props} />
  );
}

/** A money field in dollars, with the `$` sign inside (FORM-4). */
export function MoneyInput({
  ref,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) {
  return (
    <div className={styles.affixed}>
      <span className={styles.prefix} aria-hidden>
        $
      </span>
      <input
        ref={ref}
        className={`${styles.input} ${styles.withPrefix} mono`}
        inputMode="decimal"
        autoComplete="off"
        {...props}
      />
    </div>
  );
}

/** A probability from 0 to 100, with the `%` sign inside (FORM-4). */
export function PercentInput({
  ref,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) {
  return (
    <div className={styles.affixed}>
      <input
        ref={ref}
        className={`${styles.input} ${styles.withSuffix} mono`}
        inputMode="numeric"
        autoComplete="off"
        {...props}
      />
      <span className={styles.suffix} aria-hidden>
        %
      </span>
    </div>
  );
}
