import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { vi } from "vitest";
import { boardTotals } from "../lib/rules";
import { STAGES } from "../lib/stages";
import { deal } from "../test/factories";
import { jsonResponse, mockFetch } from "../test/render";
import { api, ApiError } from "./client";
import {
  keys,
  makeQueryClient,
  useContact,
  useContacts,
  useContactTimeline,
  useDashboard,
  useDeal,
  useDeals,
  useDealTimeline,
  useDelete,
  useDeleteImpact,
  useMoveDeal,
  useOrganization,
  useOrganizations,
  usePipeline,
  useSave,
} from "./queries";
import type { Pipeline } from "./types";

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderWithClient<T>(hook: () => T, client: QueryClient = makeQueryClient()) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { ...renderHook(hook, { wrapper }), client };
}

/** The app's client, without the wait between a failure and its retry. */
function clientWithoutRetryDelay() {
  const client = makeQueryClient();
  const defaults = client.getDefaultOptions();
  client.setDefaultOptions({ ...defaults, queries: { ...defaults.queries, retryDelay: 0 } });
  return client;
}

function loadsOf(calls: Array<{ method: string; path: string }>, path: string) {
  return calls.filter((call) => call.method === "GET" && call.path === path).length;
}

describe("the client's retry policy", () => {
  test("a server failure is tried once more", async () => {
    const calls = mockFetch({ "GET /deals": () => jsonResponse(500, { detail: "Server error" }) });
    const { result } = renderWithClient(() => useDeals(), clientWithoutRetryDelay());
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(loadsOf(calls, "/deals")).toBe(2);
  });

  test("a missing record or a bad request is not retried", async () => {
    const calls = mockFetch({ "GET /deals/9": () => jsonResponse(404, { detail: "Not found" }) });
    const { result } = renderWithClient(() => useDeal(9), clientWithoutRetryDelay());
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toBeInstanceOf(ApiError);
    expect(loadsOf(calls, "/deals/9")).toBe(1);
  });

  test("a network failure is tried once more", async () => {
    const fetchMock = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    vi.stubGlobal("fetch", fetchMock);
    const { result } = renderWithClient(() => useContacts(), clientWithoutRetryDelay());
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("one hook per endpoint", () => {
  test.each([
    ["useOrganizations", useOrganizations, "/organizations"],
    ["useContacts", useContacts, "/contacts"],
    ["useDeals", useDeals, "/deals"],
    ["usePipeline", usePipeline, "/pipeline"],
    ["useDashboard", useDashboard, "/dashboard"],
  ])("%s loads %s", async (_name, useList, path) => {
    mockFetch({ [`GET ${path}`]: () => ({ from: path }) });
    const { result } = renderWithClient(() => useList());
    await waitFor(() => expect(result.current.data).toEqual({ from: path }));
  });

  test.each([
    ["useOrganization", useOrganization, "/organizations/7"],
    ["useContact", useContact, "/contacts/7"],
    ["useContactTimeline", useContactTimeline, "/contacts/7/timeline"],
    ["useDeal", useDeal, "/deals/7"],
    ["useDealTimeline", useDealTimeline, "/deals/7/timeline"],
  ])("%s loads %s", async (_name, useRecord, path) => {
    mockFetch({ [`GET ${path}`]: () => ({ from: path }) });
    const { result } = renderWithClient(() => useRecord(7));
    await waitFor(() => expect(result.current.data).toEqual({ from: path }));
  });

  test.each([useOrganization, useContact, useContactTimeline, useDeal, useDealTimeline])(
    "a record hook asks for nothing when the address has no valid id",
    (useRecord) => {
      const calls = mockFetch({});
      const { result } = renderWithClient(() => useRecord(Number("abc")));
      expect(result.current.fetchStatus).toBe("idle");
      expect(calls).toEqual([]);
    },
  );

  test("the dashboard loads again every time it opens", async () => {
    const calls = mockFetch({ "GET /dashboard": () => ({ today: "2026-12-02" }) });
    const first = renderWithClient(() => useDashboard());
    await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
    first.unmount();
    const second = renderWithClient(() => useDashboard(), first.client);
    await waitFor(() => expect(loadsOf(calls, "/dashboard")).toBe(2));
    expect(second.result.current.data).toEqual({ today: "2026-12-02" });
  });

  test("delete counts load only once there is something to delete", async () => {
    const calls = mockFetch({ "GET /deals/3/delete-impact": () => ({ activities: 2 }) });
    const { result, rerender } = renderHook(
      ({ path }: { path: string | null }) => useDeleteImpact(path),
      {
        initialProps: { path: null as string | null },
        wrapper: ({ children }) => (
          <QueryClientProvider client={makeQueryClient()}>{children}</QueryClientProvider>
        ),
      },
    );
    expect(result.current.fetchStatus).toBe("idle");
    expect(calls).toEqual([]);
    rerender({ path: "/deals/3/delete-impact" });
    await waitFor(() => expect(result.current.data).toEqual({ activities: 2 }));
  });
});

describe("useSave", () => {
  test("a successful save refreshes the pages on screen", async () => {
    const calls = mockFetch({
      "GET /deals": () => [],
      "POST /deals": () => ({ id: 1 }),
    });
    const { result } = renderWithClient(() => ({
      deals: useDeals(),
      save: useSave((body: { name: string }) => api.post("/deals", body)),
    }));
    await waitFor(() => expect(result.current.deals.isSuccess).toBe(true));
    await act(() => result.current.save.mutateAsync({ name: "Acme renewal" }));
    await waitFor(() => expect(loadsOf(calls, "/deals")).toBe(2));
  });

  test("a failed save refreshes nothing", async () => {
    const calls = mockFetch({ "GET /deals": () => [] });
    const { result } = renderWithClient(() => ({
      deals: useDeals(),
      save: useSave(async () => {
        throw new ApiError(422, "Check the form");
      }),
    }));
    await waitFor(() => expect(result.current.deals.isSuccess).toBe(true));
    await act(async () => {
      await result.current.save.mutateAsync(undefined).catch(() => undefined);
    });
    await waitFor(() => expect(result.current.save.isError).toBe(true));
    expect(loadsOf(calls, "/deals")).toBe(1);
  });
});

describe("useDelete", () => {
  test("refreshes other pages but only marks the deleted record's own queries stale", async () => {
    const calls = mockFetch({
      "GET /deals": () => [],
      "GET /deals/3": () => ({ id: 3 }),
      "GET /deals/3/timeline": () => [],
      "GET /deals/3/delete-impact": () => ({ activities: 0 }),
      "GET /deals/4": () => ({ id: 4 }),
      "DELETE /deals/3": () => new Response(null, { status: 204 }),
    });
    const { result, client } = renderWithClient(() => ({
      deals: useDeals(),
      deleted: useDeal(3),
      deletedTimeline: useDealTimeline(3),
      deletedImpact: useDeleteImpact("/deals/3/delete-impact"),
      other: useDeal(4),
      remove: useDelete("deals"),
    }));
    await waitFor(() => expect(result.current.other.isSuccess).toBe(true));
    await waitFor(() => expect(result.current.deletedImpact.isSuccess).toBe(true));

    await act(() => result.current.remove.mutateAsync(3));

    await waitFor(() => expect(loadsOf(calls, "/deals")).toBe(2));
    await waitFor(() => expect(loadsOf(calls, "/deals/4")).toBe(2));
    expect(loadsOf(calls, "/deals/3")).toBe(1);
    expect(loadsOf(calls, "/deals/3/timeline")).toBe(1);
    expect(loadsOf(calls, "/deals/3/delete-impact")).toBe(1);
    expect(client.getQueryState(keys.deal(3))?.isInvalidated).toBe(true);
    expect(client.getQueryState(keys.dealTimeline(3))?.isInvalidated).toBe(true);
  });

  test("a record in another area with the same id is refreshed", async () => {
    const calls = mockFetch({
      "GET /contacts/3": () => ({ id: 3 }),
      "DELETE /deals/3": () => new Response(null, { status: 204 }),
    });
    const { result } = renderWithClient(() => ({
      contact: useContact(3),
      remove: useDelete("deals"),
    }));
    await waitFor(() => expect(result.current.contact.isSuccess).toBe(true));
    await act(() => result.current.remove.mutateAsync(3));
    await waitFor(() => expect(loadsOf(calls, "/contacts/3")).toBe(2));
  });
});

describe("useMoveDeal", () => {
  const today = "2026-12-02";
  const card = deal("new", { name: "Acme renewal", value_cents: 1_000_000 });
  const other = deal("proposal", { value_cents: 500_000 });

  function board(): Pipeline {
    return boardTotals({
      today,
      totals: { count: 0, value_cents: 0, expected_cents: 0 },
      columns: STAGES.map((stage) => ({
        stage,
        count: 0,
        value_cents: 0,
        expected_cents: 0,
        cards: [card, other].filter((d) => d.stage === stage),
      })),
    });
  }

  function cardsIn(client: QueryClient, stage: string) {
    const pipeline = client.getQueryData<Pipeline>(keys.pipeline);
    return pipeline?.columns.find((column) => column.stage === stage)?.cards ?? [];
  }

  /** Answers GET /pipeline at once and holds each move until the test settles it. */
  function holdMoves() {
    const moves: Array<{ path: string; settle: (response: Response) => void }> = [];
    let pipelineLoads = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn((input: string) => {
        const path = input.replace(/^\/api/, "");
        if (path === "/pipeline") {
          pipelineLoads += 1;
          return Promise.resolve(jsonResponse(200, board()));
        }
        return new Promise<Response>((resolve) => moves.push({ path, settle: resolve }));
      }),
    );
    return { moves, pipelineLoads: () => pipelineLoads };
  }

  function renderMove(onFailed = vi.fn()) {
    const rendered = renderWithClient(() => ({
      pipeline: usePipeline(),
      move: useMoveDeal(onFailed),
    }));
    return { ...rendered, onFailed };
  }

  const toProposal = {
    dealId: card.id,
    dealName: card.name,
    stage: "proposal",
    position: 0,
  } as const;

  test("the card and the totals move before the save finishes", async () => {
    const { moves } = holdMoves();
    const { result, client } = renderMove();
    await waitFor(() => expect(result.current.pipeline.isSuccess).toBe(true));

    act(() => result.current.move.mutate(toProposal));

    await waitFor(() =>
      expect(cardsIn(client, "proposal").map((d) => d.id)).toEqual([card.id, other.id]),
    );
    expect(cardsIn(client, "new")).toEqual([]);
    expect(cardsIn(client, "proposal")[0].probability).toBe(50);
    expect(moves.map((move) => move.path)).toEqual([`/deals/${card.id}/move`]);
  });

  test("a failed move puts the card back and reports the move", async () => {
    const { moves } = holdMoves();
    const { result, client, onFailed } = renderMove();
    await waitFor(() => expect(result.current.pipeline.isSuccess).toBe(true));

    act(() => result.current.move.mutate(toProposal));
    await waitFor(() => expect(moves).toHaveLength(1));
    await act(async () => moves[0].settle(jsonResponse(500, { detail: "Server error" })));

    await waitFor(() => expect(onFailed).toHaveBeenCalledWith(toProposal));
    expect(cardsIn(client, "new").map((d) => d.id)).toEqual([card.id]);
    expect(cardsIn(client, "proposal").map((d) => d.id)).toEqual([other.id]);
  });

  test("the board reloads once the last of several quick moves has finished", async () => {
    const { moves, pipelineLoads } = holdMoves();
    const { result } = renderMove();
    await waitFor(() => expect(result.current.pipeline.isSuccess).toBe(true));

    act(() => result.current.move.mutate(toProposal));
    act(() => result.current.move.mutate({ ...toProposal, stage: "negotiation" }));
    await waitFor(() => expect(moves).toHaveLength(2));

    await act(async () => moves[0].settle(jsonResponse(200, {})));
    expect(pipelineLoads()).toBe(1);
    await act(async () => moves[1].settle(jsonResponse(200, {})));
    await waitFor(() => expect(pipelineLoads()).toBe(2));
  });

  test("a move before the board has loaded still saves and reports a failure", async () => {
    const calls = mockFetch({
      [`POST /deals/${card.id}/move`]: () => jsonResponse(409, { detail: "Conflict" }),
    });
    const onFailed = vi.fn();
    const { result, client } = renderWithClient(() => useMoveDeal(onFailed));

    await act(async () => {
      await result.current.mutateAsync(toProposal).catch(() => undefined);
    });

    expect(calls[0].body).toEqual({ stage: "proposal", position: 0 });
    expect(onFailed).toHaveBeenCalledWith(toProposal);
    expect(client.getQueryData(keys.pipeline)).toBeUndefined();
  });
});
