import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import { AuthApiError } from "@supabase/auth-js";
import { vi } from "vitest";
import { api } from "../api/client";
import { fakeAuthClient, fakeSession, type FakeAuthClient } from "../test/fakeAuth";
import { jsonResponse } from "../test/render";
import { getAuthClient } from "./authClient";
import { SessionProvider, signIn, signOut, useSession } from "./session";

vi.mock("./authClient", () => ({ getAuthClient: vi.fn(), usesStandIn: false }));

let auth: FakeAuthClient;

beforeEach(() => {
  auth = fakeAuthClient();
  vi.mocked(getAuthClient).mockReturnValue(auth);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function SessionProbe() {
  const session = useSession();
  const reason = session.status === "signedOut" && session.ended ? " (ended)" : "";
  return <output>{session.status + reason}</output>;
}

function renderSession() {
  const queryClient = new QueryClient();
  queryClient.setQueryData(["deals"], [{ id: 1 }]);
  const { unmount } = render(
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <SessionProbe />
      </SessionProvider>
    </QueryClientProvider>,
  );
  return { queryClient, unmount };
}

test("the session is unknown until the client says, then signed out", async () => {
  renderSession();
  expect(screen.getByRole("status")).toHaveTextContent("unknown");
  expect(await screen.findByText("signedOut")).toBeInTheDocument();
});

test("a session kept in the browser starts signed in", async () => {
  auth = fakeAuthClient({ signedIn: true });
  vi.mocked(getAuthClient).mockReturnValue(auth);
  renderSession();
  expect(await screen.findByText("signedIn")).toBeInTheDocument();
});

test("signing in in this or another tab signs in, and signing out signs out", async () => {
  renderSession();
  await screen.findByText("signedOut");
  await act(() => signIn("sam@example.com", "local-only"));
  expect(screen.getByRole("status")).toHaveTextContent("signedIn");
  expect(auth.signInWithPassword).toHaveBeenCalledWith({
    email: "sam@example.com",
    password: "local-only",
  });

  // Another tab signing out reaches this one as an event (AUTH-4).
  act(() => auth.emit("SIGNED_OUT", null));
  expect(screen.getByRole("status")).toHaveTextContent("signedOut");
  act(() => auth.emit("SIGNED_IN", fakeSession()));
  expect(screen.getByRole("status")).toHaveTextContent("signedIn");
});

test("a renewed session stays signed in", async () => {
  auth = fakeAuthClient({ signedIn: true });
  vi.mocked(getAuthClient).mockReturnValue(auth);
  renderSession();
  await screen.findByText("signedIn");
  act(() => auth.emit("TOKEN_REFRESHED", fakeSession("access-token-2")));
  expect(screen.getByRole("status")).toHaveTextContent("signedIn");
});

test("signing out signs out in this browser only and drops the team's data", async () => {
  auth = fakeAuthClient({ signedIn: true });
  vi.mocked(getAuthClient).mockReturnValue(auth);
  const { queryClient } = renderSession();
  await screen.findByText("signedIn");
  expect(queryClient.getQueryData(["deals"])).toBeDefined();

  await act(() => signOut());
  expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  expect(screen.getByRole("status")).toHaveTextContent("signedOut");
  expect(queryClient.getQueryData(["deals"])).toBeUndefined();
});

test("signIn resolves with the client's error, or with what it threw", async () => {
  const wrong = new AuthApiError("Invalid login credentials", 400, "invalid_credentials");
  auth.signInWithPassword.mockResolvedValueOnce({ error: wrong });
  await expect(signIn("sam@example.com", "nope")).resolves.toBe(wrong);

  const thrown = new Error("Something broke");
  auth.signInWithPassword.mockRejectedValueOnce(thrown);
  await expect(signIn("sam@example.com", "nope")).resolves.toBe(thrown);
});

test("requests carry the session's access token", async () => {
  auth = fakeAuthClient({ signedIn: true });
  vi.mocked(getAuthClient).mockReturnValue(auth);
  const fetchMock = vi.fn(async () => jsonResponse(200, []));
  vi.stubGlobal("fetch", fetchMock);
  renderSession();
  await screen.findByText("signedIn");

  await api.get("/deals");
  expect(fetchMock).toHaveBeenCalledWith(
    "/api/deals",
    expect.objectContaining({ headers: { Authorization: "Bearer access-token-1" } }),
  );
});

test("signed out, requests carry no token", async () => {
  const fetchMock = vi.fn(async () => jsonResponse(200, []));
  vi.stubGlobal("fetch", fetchMock);
  renderSession();
  await screen.findByText("signedOut");
  await api.get("/deals");
  expect(fetchMock).toHaveBeenCalledWith("/api/deals", expect.objectContaining({ headers: {} }));
});

test("a 401 from the API ends the session, with the reason, and drops the data", async () => {
  auth = fakeAuthClient({ signedIn: true });
  vi.mocked(getAuthClient).mockReturnValue(auth);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => jsonResponse(401, { detail: "Sign in" })),
  );
  const { queryClient } = renderSession();
  await screen.findByText("signedIn");

  await act(() => api.get("/deals").catch(() => undefined));
  expect(screen.getByRole("status")).toHaveTextContent("signedOut (ended)");
  expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  expect(queryClient.getQueryData(["deals"])).toBeUndefined();

  // Signing in again leaves the note behind.
  await act(() => signIn("sam@example.com", "local-only"));
  expect(screen.getByRole("status")).toHaveTextContent("signedIn");
});

test("once unmounted, the session lets go of the client and of requests", async () => {
  auth = fakeAuthClient({ signedIn: true });
  vi.mocked(getAuthClient).mockReturnValue(auth);
  const fetchMock = vi.fn(async () => jsonResponse(200, []));
  vi.stubGlobal("fetch", fetchMock);
  const { unmount } = renderSession();
  await screen.findByText("signedIn");

  unmount();
  await api.get("/deals");
  expect(fetchMock).toHaveBeenCalledWith("/api/deals", expect.objectContaining({ headers: {} }));
  act(() => auth.emit("SIGNED_OUT", null));
});
