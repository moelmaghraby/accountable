/** The sign-in screen's messages (AUTH-2), and the auth client's errors turned into them. */

import { isAuthApiError, isAuthRetryableFetchError } from "@supabase/auth-js";

export const SIGN_IN_MESSAGES = {
  emailMissing: "Enter your email address",
  emailInvalid: "Enter an email address like name@company.com",
  passwordMissing: "Enter your password",
  wrongCredentials: "That email and password don't match. Try again.",
  tooManyAttempts: "Too many attempts. Wait a minute, then try again.",
  unreachable: "Couldn't reach the sign-in service. Check your internet connection and try again.",
  unknown: "Couldn't sign in. Try again.",
  sessionEnded: "Your session has ended. Sign in to carry on.",
  standIn:
    "Local copy. Sign in as sam@example.com or maria@example.com with the password local-only.",
};

/** The message for a failed sign-in. It never says whether the email or the password was wrong. */
export function signInErrorMessage(error: unknown): string {
  if (isAuthRetryableFetchError(error)) return SIGN_IN_MESSAGES.unreachable;
  if (isAuthApiError(error)) {
    if (error.status === 429) return SIGN_IN_MESSAGES.tooManyAttempts;
    if (error.code === "invalid_credentials") return SIGN_IN_MESSAGES.wrongCredentials;
  }
  return SIGN_IN_MESSAGES.unknown;
}
