import type { AuthChangeEvent, AuthError, Session } from "@supabase/auth-js";
import { vi } from "vitest";
import type { SessionClient } from "../auth/authClient";

type Listener = (event: AuthChangeEvent, session: Session | null) => void;

export function fakeSession(accessToken = "access-token-1"): Session {
  return {
    access_token: accessToken,
    refresh_token: "refresh-token-1",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    token_type: "bearer",
    user: {
      id: "sam",
      aud: "authenticated",
      email: "sam@example.com",
      app_metadata: {},
      user_metadata: { display_name: "Sam Lee" },
      created_at: "2026-12-01T00:00:00Z",
    },
  };
}

/**
 * A stand-in for the auth client. Like the real one, it tells each new listener the session it
 * starts with, then every change. `emit` plays an event from elsewhere, such as another tab.
 */
export function fakeAuthClient({ signedIn = false } = {}) {
  let session: Session | null = signedIn ? fakeSession() : null;
  const listeners = new Set<Listener>();

  function emit(event: AuthChangeEvent, next: Session | null) {
    session = next;
    listeners.forEach((listener) => listener(event, next));
  }

  const client = {
    emit,
    getSession: vi.fn(async () => ({ data: { session } })),
    onAuthStateChange: vi.fn((listener: Listener) => {
      listeners.add(listener);
      queueMicrotask(() => listener("INITIAL_SESSION", session));
      return { data: { subscription: { unsubscribe: () => listeners.delete(listener) } } };
    }),
    signInWithPassword: vi.fn(async () => {
      emit("SIGNED_IN", fakeSession());
      return { error: null as AuthError | null };
    }),
    signOut: vi.fn(async () => {
      emit("SIGNED_OUT", null);
      return { error: null as AuthError | null };
    }),
  } satisfies SessionClient & { emit: typeof emit };
  return client;
}

export type FakeAuthClient = ReturnType<typeof fakeAuthClient>;
