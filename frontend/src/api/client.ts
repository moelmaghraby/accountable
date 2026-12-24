/** A small fetch wrapper for the JSON API under /api. */

export class ApiError extends Error {
  status: number;
  /** Field messages from a 422 response: {field: message}. */
  fieldErrors: Record<string, string>;

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

type Method = "GET" | "POST" | "PATCH" | "DELETE";

/** How requests learn the sign-in, set by the session (auth/session.tsx). */
export interface ApiAuth {
  /** The current access token, renewed first if it's about to expire, or null. */
  accessToken(): Promise<string | null>;
  /** The backend refused the sign-in (AUTH-5). */
  onUnauthorized(): void;
}

const signedOut: ApiAuth = { accessToken: async () => null, onUnauthorized: () => {} };
let auth: ApiAuth = signedOut;

/** Connects the session to every request; returns a function that disconnects it. */
export function connectAuth(sessionAuth: ApiAuth): () => void {
  auth = sessionAuth;
  return () => {
    if (auth === sessionAuth) auth = signedOut;
  };
}

async function headersFor(body: unknown): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  const token = await auth.accessToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  return headers;
}

export async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: await headersFor(body),
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Couldn't reach Accountable");
  }
  if (response.status === 204) return undefined as T;
  // A 401 ends the session (AUTH-5). A 503, when the backend can't reach the sign-in service,
  // is an ordinary failure, so nobody is signed out because the network is down (Risk 8).
  if (response.status === 401) auth.onUnauthorized();
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const fieldErrors = data && typeof data.errors === "object" ? data.errors : {};
    throw new ApiError(response.status, data?.detail ?? response.statusText, fieldErrors);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body: unknown) => request<T>("POST", path, body),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, body),
  delete: (path: string) => request<void>("DELETE", path),
};

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}
