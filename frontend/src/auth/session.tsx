/**
 * Who is signed in, as far as this browser knows. The state follows the auth client's events,
 * so signing in or out in one tab does the same in the others (AUTH-3, AUTH-4).
 */

import { useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { connectAuth } from "../api/client";
import { getAuthClient } from "./authClient";

export type SessionState =
  | { status: "unknown" }
  /** `ended` is true when the backend refused the session while the app was open (AUTH-5). */
  | { status: "signedOut"; ended: boolean }
  | { status: "signedIn" };

const SessionContext = createContext<SessionState>({ status: "unknown" });

const UNKNOWN: SessionState = { status: "unknown" };
const SIGNED_IN: SessionState = { status: "signedIn" };
const SIGNED_OUT: SessionState = { status: "signedOut", ended: false };
const ENDED: SessionState = { status: "signedOut", ended: true };

/** A signed-out state keeps its reason, so the session-ended note outlasts the sign-out it causes. */
function afterEvent(current: SessionState, signedIn: boolean): SessionState {
  if (signedIn) return SIGNED_IN;
  return current.status === "signedOut" ? current : SIGNED_OUT;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<SessionState>(UNKNOWN);

  useEffect(() => {
    const client = getAuthClient();
    const { data } = client.onAuthStateChange((_event, current) => {
      setSession((previous) => afterEvent(previous, current !== null));
    });
    const disconnect = connectAuth({
      accessToken: async () => (await client.getSession()).data.session?.access_token ?? null,
      onUnauthorized: () => {
        setSession(ENDED);
        void client.signOut({ scope: "local" });
      },
    });
    return () => {
      data.subscription.unsubscribe();
      disconnect();
    };
  }, []);

  // Signed out, the team's data held in the browser is dropped (AUTH-4).
  useEffect(() => {
    if (session.status === "signedOut") queryClient.clear();
  }, [session.status, queryClient]);

  return <SessionContext value={session}>{children}</SessionContext>;
}

export function useSession(): SessionState {
  return useContext(SessionContext);
}

/** Signs in with an email and password; resolves with the error, or null once signed in. */
export async function signIn(email: string, password: string): Promise<unknown> {
  try {
    const { error } = await getAuthClient().signInWithPassword({ email, password });
    return error;
  } catch (error) {
    return error;
  }
}

/** Signs out in this browser, in every tab, straight away (AUTH-4, MENU-2). */
export async function signOut(): Promise<void> {
  await getAuthClient().signOut({ scope: "local" });
}
