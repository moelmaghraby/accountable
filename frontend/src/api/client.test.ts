import { vi } from "vitest";
import { jsonResponse, mockFetch } from "../test/render";
import { api, ApiError, isNotFound } from "./client";

afterEach(() => {
  vi.unstubAllGlobals();
});

async function caught(promise: Promise<unknown>): Promise<ApiError> {
  const error = await promise.then(
    () => null,
    (reason: unknown) => reason,
  );
  if (!(error instanceof ApiError)) throw new Error("Expected an ApiError");
  return error;
}

test("GET returns the parsed JSON", async () => {
  mockFetch({ "GET /deals/3": () => ({ id: 3, name: "Acme renewal" }) });
  await expect(api.get("/deals/3")).resolves.toEqual({ id: 3, name: "Acme renewal" });
});

test("POST and PATCH send the body as JSON", async () => {
  const calls = mockFetch({
    "POST /deals": (body) => ({ id: 4, ...(body as object) }),
    "PATCH /deals/4": (body) => ({ id: 4, ...(body as object) }),
  });
  await expect(api.post("/deals", { name: "New deal" })).resolves.toEqual({
    id: 4,
    name: "New deal",
  });
  await api.patch("/deals/4", { stage: "won" });
  expect(calls).toEqual([
    { method: "POST", path: "/deals", body: { name: "New deal" } },
    { method: "PATCH", path: "/deals/4", body: { stage: "won" } },
  ]);
});

test("only requests with a body say they send JSON", async () => {
  const fetchMock = vi.fn(async () => jsonResponse(200, {}));
  vi.stubGlobal("fetch", fetchMock);
  await api.get("/deals");
  await api.post("/deals", { name: "x" });
  expect(fetchMock).toHaveBeenNthCalledWith(1, "/api/deals", {
    method: "GET",
    headers: undefined,
    body: undefined,
  });
  expect(fetchMock).toHaveBeenNthCalledWith(2, "/api/deals", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "x" }),
  });
});

test("DELETE resolves with nothing on 204 No Content", async () => {
  const calls = mockFetch({ "DELETE /deals/3": () => new Response(null, { status: 204 }) });
  await expect(api.delete("/deals/3")).resolves.toBeUndefined();
  expect(calls[0].method).toBe("DELETE");
});

test("a failed request carries the status, the detail and the field errors", async () => {
  mockFetch({
    "POST /contacts": () =>
      jsonResponse(422, { detail: "Check the form", errors: { email: "Enter an email address" } }),
  });
  const error = await caught(api.post("/contacts", { email: "x" }));
  expect(error.status).toBe(422);
  expect(error.message).toBe("Check the form");
  expect(error.fieldErrors).toEqual({ email: "Enter an email address" });
});

test("a failure without JSON falls back to the status text", async () => {
  mockFetch({
    "GET /dashboard": () =>
      new Response("<html>oops</html>", { status: 502, statusText: "Bad Gateway" }),
  });
  const error = await caught(api.get("/dashboard"));
  expect(error.status).toBe(502);
  expect(error.message).toBe("Bad Gateway");
  expect(error.fieldErrors).toEqual({});
});

test("a network failure says Accountable couldn't be reached", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }),
  );
  const error = await caught(api.get("/deals"));
  expect(error.status).toBe(0);
  expect(error.message).toBe("Couldn't reach Accountable");
});

test("isNotFound is true only for a 404 from the API", () => {
  expect(isNotFound(new ApiError(404, "Not found"))).toBe(true);
  expect(isNotFound(new ApiError(500, "Server error"))).toBe(false);
  expect(isNotFound(new Error("Not found"))).toBe(false);
  expect(isNotFound(undefined)).toBe(false);
});

test("a failure with a detail but no field errors has empty field errors", async () => {
  mockFetch({ "GET /deals/9": () => jsonResponse(404, { detail: "Deal not found" }) });
  const error = await caught(api.get("/deals/9"));
  expect(error.message).toBe("Deal not found");
  expect(error.fieldErrors).toEqual({});
});
