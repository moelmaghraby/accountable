/**
 * The one Supabase Auth client. It keeps the session in this browser's localStorage, renews
 * it while the app is open and shares it with every tab (AUTH-3, AUTH-4).
 */

import { AuthClient, type AuthChangeEvent, type AuthError, type Session } from "@supabase/auth-js";

declare global {
  // Set by vite.config.ts, by name, from the environment or the repo root's .env.
  interface ImportMetaEnv {
    readonly SUPABASE_URL: string;
    readonly SUPABASE_PUBLISHABLE_KEY: string;
    readonly ACCOUNTABLE_AUTH_STAND_IN: string;
  }
}

export const STORAGE_KEY = "accountable-auth";

/** True when `npm run dev:local` or the end-to-end tests sign in through the stand-in (RUN-5). */
export const usesStandIn = ["1", "true"].includes(
  import.meta.env.ACCOUNTABLE_AUTH_STAND_IN.toLowerCase(),
);

/** The part of the auth client the app uses, so tests can stand in for it. */
export interface SessionClient {
  getSession(): Promise<{ data: { session: Session | null } }>;
  onAuthStateChange(callback: (event: AuthChangeEvent, session: Session | null) => void): {
    data: { subscription: { unsubscribe(): void } };
  };
  signInWithPassword(credentials: {
    email: string;
    password: string;
  }): Promise<{ error: AuthError | null }>;
  signOut(options: { scope: "local" }): Promise<{ error: AuthError | null }>;
}

let client: SessionClient | undefined;

/** Made on first use, so nothing reads storage or the network until the app starts. */
export function getAuthClient(): SessionClient {
  client ??= new AuthClient({
    url: `${import.meta.env.SUPABASE_URL}/auth/v1`,
    headers: { apikey: import.meta.env.SUPABASE_PUBLISHABLE_KEY },
    storageKey: STORAGE_KEY,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  });
  return client;
}
