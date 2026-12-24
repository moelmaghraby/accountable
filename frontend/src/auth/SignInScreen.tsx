import { CircleAlert, Check } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "../components/Button";
import { Field, fieldAria, TextInput } from "../components/Field";
import { usePageTitle } from "../components/PageHeader";
import { EMAIL_PATTERN } from "../lib/validation";
import { usesStandIn } from "./authClient";
import { signIn, useSession } from "./session";
import { SIGN_IN_MESSAGES, signInErrorMessage } from "./signInMessages";
import styles from "./SignInScreen.module.css";

interface FieldErrors {
  email?: string;
  password?: string;
}

function checkFields(email: string, password: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!email) errors.email = SIGN_IN_MESSAGES.emailMissing;
  else if (!EMAIL_PATTERN.test(email)) errors.email = SIGN_IN_MESSAGES.emailInvalid;
  if (!password) errors.password = SIGN_IN_MESSAGES.passwordMissing;
  return errors;
}

/** Shown at any address while signed out, in place of the page (AUTH-1, AUTH-2). */
export function SignInScreen() {
  usePageTitle("Sign in");
  const session = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const emailInput = useRef<HTMLInputElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);

  const sessionEnded = session.status === "signedOut" && session.ended && failure === null;

  useEffect(() => emailInput.current?.focus(), []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const trimmedEmail = email.trim();
    const errors = checkFields(trimmedEmail, password);
    setFieldErrors(errors);
    if (errors.email || errors.password) {
      (errors.email ? emailInput : passwordInput).current?.focus();
      return;
    }

    setBusy(true);
    const error = await signIn(trimmedEmail, password);
    if (!error) return; // The session's SIGNED_IN event swaps this screen for the page.
    setBusy(false);
    setFailure(signInErrorMessage(error));
    setPassword("");
    passwordInput.current?.focus();
  }

  return (
    <main className={styles.screen}>
      <div className={styles.column}>
        <div className={styles.brand}>
          <span className={styles.mark} aria-hidden>
            <Check size={20} strokeWidth={3} />
          </span>
          <span className={styles.name}>Accountable</span>
        </div>
        <form className={styles.panel} onSubmit={submit} noValidate>
          <h1 className={styles.title}>Sign in</h1>
          {failure && (
            <p role="alert" className={`${styles.message} ${styles.error}`}>
              <CircleAlert size={16} aria-hidden className={styles.icon} />
              {failure}
            </p>
          )}
          {sessionEnded && (
            <p role="status" className={`${styles.message} ${styles.ended}`}>
              {SIGN_IN_MESSAGES.sessionEnded}
            </p>
          )}
          {usesStandIn && (
            <p className={`${styles.message} ${styles.standIn}`}>{SIGN_IN_MESSAGES.standIn}</p>
          )}
          <Field id="sign-in-email" label="Email" error={fieldErrors.email}>
            <TextInput
              ref={emailInput}
              {...fieldAria("sign-in-email", fieldErrors.email)}
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </Field>
          <Field id="sign-in-password" label="Password" error={fieldErrors.password}>
            <TextInput
              ref={passwordInput}
              {...fieldAria("sign-in-password", fieldErrors.password)}
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </Field>
          <Button type="submit" variant="primary" className={styles.submit} disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </Button>
        </form>
        <p className={styles.footnote}>
          Need an account? Ask whoever runs Accountable for your team.
        </p>
      </div>
    </main>
  );
}
