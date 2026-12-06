import { QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { vi } from "vitest";
import { makeQueryClient } from "../api/queries";

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname + location.search}</output>;
}

/**
 * Render with a fresh query client and a router at `route`. A BrowserRouter on jsdom's
 * history, like the app, since the app reads window.location (lib/searchParams.ts).
 */
export function renderWithProviders(ui: ReactElement, { route = "/", path = "*" } = {}) {
  window.history.replaceState(null, "", route);
  const queryClient = makeQueryClient();
  queryClient.setDefaultOptions({
    queries: { retry: false, gcTime: Infinity },
    mutations: { retry: false },
  });
  const result = render(
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path={path} element={ui} />
        </Routes>
        <LocationProbe />
      </BrowserRouter>
    </QueryClientProvider>,
  );
  return { ...result, queryClient };
}

/** Replace fetch with handlers keyed by "METHOD /path". Unknown requests fail the test. */
export function mockFetch(handlers: Record<string, (body: unknown) => unknown>) {
  const calls: Array<{ method: string; path: string; body: unknown }> = [];
  const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input.toString();
    const method = init?.method ?? "GET";
    const path = url.replace(/^\/api/, "");
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, path, body });
    const handler = handlers[`${method} ${path}`];
    if (!handler) throw new Error(`Unexpected request: ${method} ${path}`);
    const result = handler(body);
    if (result instanceof Response) return result;
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return calls;
}

export function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
