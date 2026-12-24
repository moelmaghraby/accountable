import { AuthClient } from "@supabase/auth-js";
import { vi } from "vitest";
import { getAuthClient, STORAGE_KEY } from "./authClient";

vi.mock("@supabase/auth-js", () => ({ AuthClient: vi.fn() }));

test("one client keeps and renews the session in this browser, made on first use", () => {
  expect(AuthClient).not.toHaveBeenCalled();
  const client = getAuthClient();
  expect(getAuthClient()).toBe(client);
  expect(AuthClient).toHaveBeenCalledTimes(1);
  expect(AuthClient).toHaveBeenCalledWith(
    expect.objectContaining({
      url: expect.stringMatching(/\/auth\/v1$/),
      headers: { apikey: expect.any(String) },
      storageKey: STORAGE_KEY,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    }),
  );
});
