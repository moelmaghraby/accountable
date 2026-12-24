import { AuthApiError, AuthRetryableFetchError, AuthUnknownError } from "@supabase/auth-js";
import { signInErrorMessage } from "./signInMessages";

test("a wrong email or password says they don't match, without saying which", () => {
  const error = new AuthApiError("Invalid login credentials", 400, "invalid_credentials");
  expect(signInErrorMessage(error)).toBe("That email and password don't match. Try again.");
});

test("a 429 says to wait", () => {
  const error = new AuthApiError("Request rate limit reached", 429, "over_request_rate_limit");
  expect(signInErrorMessage(error)).toBe("Too many attempts. Wait a minute, then try again.");
});

test.each([
  ["a network failure", new AuthRetryableFetchError("Failed to fetch", 0)],
  ["a server error", new AuthRetryableFetchError("Bad Gateway", 502)],
])("%s says the sign-in service couldn't be reached", (_case, error) => {
  expect(signInErrorMessage(error)).toBe(
    "Couldn't reach the sign-in service. Check your internet connection and try again.",
  );
});

test.each([
  ["another API error", new AuthApiError("Email not confirmed", 400, "email_not_confirmed")],
  ["an unreadable answer", new AuthUnknownError("Unexpected token <", null)],
  ["any other error", new Error("Something broke")],
])("%s says the sign-in failed", (_case, error) => {
  expect(signInErrorMessage(error)).toBe("Couldn't sign in. Try again.");
});
