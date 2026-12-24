// A stand-in for Supabase Auth, for npm run dev:local and the end-to-end tests (RUN-5, decision 22).
// It answers only what the browser's auth client (@supabase/auth-js) calls, for two made-up
// people, and signs their tokens with an ES256 key made when it starts. Anything else gets a 404
// and a line naming the call, so a call it doesn't know fails a test rather than working by
// accident (Risk 12). Node built-in modules only.
//
// Run on its own: SUPABASE_URL=http://127.0.0.1:8200 node scripts/auth-stand-in.mjs
import { generateKeyPairSync, randomBytes, randomUUID, sign, verify } from "node:crypto";
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";

export const defaultStandInUrl = "http://127.0.0.1:8001";
export const standInPassword = "local-only";
export const standInPeople = [
  { id: "00000000-0000-4000-8000-000000000001", email: "sam@example.com", name: "Sam Lee" },
  { id: "00000000-0000-4000-8000-000000000002", email: "maria@example.com", name: "Maria Lopez" },
];

const tokenLifetimeSeconds = 3600;
const addedAt = "2026-01-01T00:00:00.000Z";
const apiVersion = "2024-01-01";

function makeSigningKey() {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const kid = `stand-in-${randomBytes(6).toString("hex")}`;
  const jwk = {
    ...publicKey.export({ format: "jwk" }),
    kid,
    alg: "ES256",
    use: "sig",
    key_ops: ["verify"],
  };
  return { privateKey, publicKey, kid, jwk };
}

const base64url = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
// ES256 signatures in a JWT are the raw r and s values, not DER.
const ecdsa = (key) => ({ key, dsaEncoding: "ieee-p1363" });

function signToken(key, claims) {
  const signed = `${base64url({ alg: "ES256", typ: "JWT", kid: key.kid })}.${base64url(claims)}`;
  return `${signed}.${sign("sha256", Buffer.from(signed), ecdsa(key.privateKey)).toString("base64url")}`;
}

/** The claims of a token this stand-in signed and that hasn't expired, or null. */
function readToken(key, token) {
  const [header, claims, signature] = token.split(".");
  if (!header || !claims || !signature) return null;
  try {
    const signed = Buffer.from(`${header}.${claims}`);
    if (!verify("sha256", signed, ecdsa(key.publicKey), Buffer.from(signature, "base64url")))
      return null;
    const parsed = JSON.parse(Buffer.from(claims, "base64url").toString("utf8"));
    return parsed.exp > Date.now() / 1000 ? parsed : null;
  } catch {
    return null;
  }
}

function userOf(person) {
  return {
    id: person.id,
    aud: "authenticated",
    role: "authenticated",
    email: person.email,
    email_confirmed_at: addedAt,
    phone: "",
    confirmed_at: addedAt,
    last_sign_in_at: new Date().toISOString(),
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: {
      display_name: person.name,
      email: person.email,
      email_verified: true,
      sub: person.id,
    },
    identities: [],
    created_at: addedAt,
    updated_at: addedAt,
    is_anonymous: false,
  };
}

class StandInError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const invalidCredentials = () =>
  new StandInError(400, "invalid_credentials", "Invalid login credentials");

/** The sign-ins the stand-in knows: each session's person, and which session each refresh token renews. */
class Sessions {
  #personOf = new Map();
  #sessionOf = new Map();

  start(person) {
    const sessionId = randomUUID();
    this.#personOf.set(sessionId, person);
    return { sessionId, refreshToken: this.#newRefreshToken(sessionId) };
  }

  /** A new refresh token for the session `refreshToken` belongs to, or throws as Supabase does. */
  renew(refreshToken) {
    const sessionId = this.#sessionOf.get(refreshToken);
    const person = sessionId && this.#personOf.get(sessionId);
    if (!person) {
      throw new StandInError(
        400,
        "refresh_token_not_found",
        "Invalid Refresh Token: Refresh Token Not Found",
      );
    }
    return { sessionId, person, refreshToken: this.#newRefreshToken(sessionId) };
  }

  /** Signs out as Supabase's scopes do: this session (local), the person's others, or all of them (global). */
  end(claims, scope) {
    for (const [sessionId, person] of this.#personOf) {
      const isThisSession = sessionId === claims.session_id;
      if (person.id !== claims.sub) continue;
      if (scope === "local" && !isThisSession) continue;
      if (scope === "others" && isThisSession) continue;
      this.#personOf.delete(sessionId);
    }
  }

  #newRefreshToken(sessionId) {
    const refreshToken = randomBytes(16).toString("base64url");
    this.#sessionOf.set(refreshToken, sessionId);
    return refreshToken;
  }
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.setEncoding("utf8");
    request.on("data", (chunk) => (body += chunk));
    request.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new StandInError(400, "bad_json", "Could not parse request body as JSON"));
      }
    });
    request.on("error", reject);
  });
}

function corsHeaders(request) {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers":
      request.headers["access-control-request-headers"] ??
      "authorization, apikey, content-type, x-client-info, x-supabase-api-version",
    "Access-Control-Expose-Headers": "X-Supabase-Api-Version",
    "Access-Control-Max-Age": "600",
  };
}

// Supabase's error shape. auth-js reads the code from error_code when it can't read the
// X-Supabase-Api-Version header, and from it too when the header is there but code is a number.
const errorBody = (status, code, message) => ({ code: status, error_code: code, msg: message });

function send(request, response, status, body) {
  const headers = { ...corsHeaders(request), "X-Supabase-Api-Version": apiVersion };
  if (body === undefined) {
    response.writeHead(status, headers).end();
    return;
  }
  response
    .writeHead(status, { ...headers, "Content-Type": "application/json" })
    .end(JSON.stringify(body));
}

/** Start the stand-in at `url`'s host and port. Resolves to the listening server. */
export function startAuthStandIn({ url = defaultStandInUrl, log = console.log } = {}) {
  const { hostname, port, protocol } = new URL(url);
  if (protocol !== "http:" || !["127.0.0.1", "localhost"].includes(hostname)) {
    return Promise.reject(
      new Error(`The stand-in only runs on this computer, over http, not at ${url}.`),
    );
  }
  const issuer = `${url.replace(/\/+$/, "")}/auth/v1`;
  const key = makeSigningKey();
  const sessions = new Sessions();

  function sessionFor(person, { sessionId, refreshToken }) {
    const issuedAt = Math.floor(Date.now() / 1000);
    const expiresAt = issuedAt + tokenLifetimeSeconds;
    const user = userOf(person);
    const accessToken = signToken(key, {
      iss: issuer,
      sub: person.id,
      aud: "authenticated",
      exp: expiresAt,
      iat: issuedAt,
      email: person.email,
      phone: "",
      app_metadata: user.app_metadata,
      user_metadata: user.user_metadata,
      role: "authenticated",
      aal: "aal1",
      amr: [{ method: "password", timestamp: issuedAt }],
      session_id: sessionId,
      is_anonymous: false,
    });
    return {
      access_token: accessToken,
      token_type: "bearer",
      expires_in: tokenLifetimeSeconds,
      expires_at: expiresAt,
      refresh_token: refreshToken,
      user,
    };
  }

  function signedInClaims(request) {
    const match = /^Bearer (.+)$/.exec(request.headers.authorization ?? "");
    if (!match)
      throw new StandInError(
        401,
        "no_authorization",
        "This endpoint requires a valid Bearer token",
      );
    const claims = readToken(key, match[1]);
    if (!claims)
      throw new StandInError(403, "bad_jwt", "invalid JWT: unable to parse or verify signature");
    return claims;
  }

  async function signInWithPassword(request) {
    const { email, password } = await readJson(request);
    const person = standInPeople.find(
      (p) =>
        p.email ===
        String(email ?? "")
          .trim()
          .toLowerCase(),
    );
    if (!person || password !== standInPassword) throw invalidCredentials();
    return sessionFor(person, sessions.start(person));
  }

  async function refresh(request) {
    const { refresh_token: refreshToken } = await readJson(request);
    const { person, ...session } = sessions.renew(String(refreshToken ?? ""));
    return sessionFor(person, session);
  }

  // Keyed by method, path and, for the token endpoint, its grant type.
  const routes = {
    "POST /auth/v1/token?grant_type=password": signInWithPassword,
    "POST /auth/v1/token?grant_type=refresh_token": refresh,
    // Unlike Supabase, this doesn't ask whether the token's session was signed out since: tests
    // signed in as the same person in parallel then can't sign each other out.
    "GET /auth/v1/user": async (request) => {
      const claims = signedInClaims(request);
      return userOf(standInPeople.find((p) => p.id === claims.sub));
    },
    "POST /auth/v1/logout": async (request, query) => {
      sessions.end(signedInClaims(request), query.get("scope") ?? "global");
      return undefined;
    },
    "GET /auth/v1/.well-known/jwks.json": async () => ({ keys: [key.jwk] }),
  };
  const knownPaths = new Set(Object.keys(routes).map((route) => route.split(/[ ?]/)[1]));

  function routeOf(request, { pathname, searchParams }) {
    const grantType =
      pathname === "/auth/v1/token" ? `?grant_type=${searchParams.get("grant_type")}` : "";
    return routes[`${request.method} ${pathname}${grantType}`];
  }

  async function answer(request, response) {
    const { pathname, searchParams } = new URL(request.url, url);
    if (request.method === "OPTIONS" && knownPaths.has(pathname))
      return send(request, response, 204);
    const route = routeOf(request, { pathname, searchParams });
    if (!route) {
      const call = `${request.method} ${request.url}`;
      log(`The stand-in doesn't answer ${call}`);
      const message = `The stand-in doesn't answer ${call}`;
      return send(request, response, 404, errorBody(404, "not_found", message));
    }
    try {
      const body = await route(request, searchParams);
      send(request, response, body === undefined ? 204 : 200, body);
    } catch (error) {
      if (!(error instanceof StandInError)) throw error;
      send(request, response, error.status, errorBody(error.status, error.code, error.message));
    }
  }

  const server = createServer((request, response) => {
    answer(request, response).catch((error) => {
      log(`The stand-in failed on ${request.method} ${request.url}: ${error.message}`);
      send(request, response, 500, errorBody(500, "unexpected_failure", error.message));
    });
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(Number(port), hostname, () => resolve(server));
  });
}

async function main() {
  const url = process.env.SUPABASE_URL || defaultStandInUrl;
  try {
    const server = await startAuthStandIn({ url });
    console.log(`Stand-in for Supabase Auth at ${url}`);
    for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
      process.on(signal, () => {
        server.closeAllConnections();
        server.close(() => process.exit(0));
      });
    }
  } catch (error) {
    console.error(`The stand-in for Supabase Auth couldn't start: ${error.message}`);
    process.exit(1);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main();
