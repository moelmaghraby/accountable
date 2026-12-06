/**
 * Query keys, one hook per endpoint, and mutations. After any save every query is marked
 * stale, so the record, its table, its timeline, the pipeline and the dashboard all refresh.
 */

import {
  QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import { applyMove } from "../lib/rules";
import type { Stage } from "../lib/stages";
import { api, ApiError } from "./client";
import type {
  Activity,
  Contact,
  ContactDetail,
  Dashboard,
  Deal,
  MoveResult,
  OrganizationDetail,
  OrganizationListItem,
  Pipeline,
} from "./types";

export const keys = {
  organizations: ["organizations"] as const,
  organization: (id: number) => ["organizations", id] as const,
  contacts: ["contacts"] as const,
  contact: (id: number) => ["contacts", id] as const,
  contactTimeline: (id: number) => ["contacts", id, "timeline"] as const,
  deals: ["deals"] as const,
  deal: (id: number) => ["deals", id] as const,
  dealTimeline: (id: number) => ["deals", id, "timeline"] as const,
  pipeline: ["pipeline"] as const,
  dashboard: ["dashboard"] as const,
  impact: (path: string) => ["impact", path] as const,
};

export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // A missing record or a bad request won't fix itself; try other failures once more.
        retry: (count, error) =>
          !(error instanceof ApiError && error.status >= 400 && error.status < 500) && count < 1,
        refetchOnWindowFocus: false,
        staleTime: 0,
      },
      mutations: { retry: false },
    },
  });
}

function get<T>(key: QueryKey, path: string, enabled = true) {
  return { queryKey: key, queryFn: () => api.get<T>(path), enabled };
}

export const useOrganizations = () =>
  useQuery(get<OrganizationListItem[]>(keys.organizations, "/organizations"));
export const useOrganization = (id: number) =>
  useQuery(
    get<OrganizationDetail>(keys.organization(id), `/organizations/${id}`, Number.isFinite(id)),
  );
export const useContacts = () => useQuery(get<Contact[]>(keys.contacts, "/contacts"));
export const useContact = (id: number) =>
  useQuery(get<ContactDetail>(keys.contact(id), `/contacts/${id}`, Number.isFinite(id)));
export const useContactTimeline = (id: number) =>
  useQuery(
    get<Activity[]>(keys.contactTimeline(id), `/contacts/${id}/timeline`, Number.isFinite(id)),
  );
export const useDeals = () => useQuery(get<Deal[]>(keys.deals, "/deals"));
export const useDeal = (id: number) =>
  useQuery(get<Deal>(keys.deal(id), `/deals/${id}`, Number.isFinite(id)));
export const useDealTimeline = (id: number) =>
  useQuery(get<Activity[]>(keys.dealTimeline(id), `/deals/${id}/timeline`, Number.isFinite(id)));
export const usePipeline = () => useQuery(get<Pipeline>(keys.pipeline, "/pipeline"));
// DASH-7: every figure comes from the database each time the dashboard opens.
export const useDashboard = () =>
  useQuery({ ...get<Dashboard>(keys.dashboard, "/dashboard"), refetchOnMount: "always" });
export const useDeleteImpact = <T>(path: string | null) =>
  useQuery({
    queryKey: keys.impact(path ?? ""),
    queryFn: () => api.get<T>(path!),
    enabled: path !== null,
    staleTime: 0,
    gcTime: 0,
  });

/** A save that refreshes every query when it succeeds. */
export function useSave<TVariables, TResult = unknown>(
  mutationFn: (variables: TVariables) => Promise<TResult>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    // Not awaited: the dialog can close while the pages refresh.
    onSuccess: () => {
      void queryClient.invalidateQueries();
    },
  });
}

export type RecordArea = "organizations" | "contacts" | "deals" | "activities";

/**
 * A delete. Like useSave, but the deleted record's own queries (its page, timeline and
 * delete counts) are only marked stale: refetching them now would just get a 404.
 */
export function useDelete(area: RecordArea) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/${area}/${id}`),
    onSuccess: (_result, id) => {
      const own = (key: readonly unknown[]) =>
        (key[0] === area && key[1] === id) ||
        (key[0] === "impact" && typeof key[1] === "string" && key[1].startsWith(`/${area}/${id}/`));
      void queryClient.invalidateQueries({
        predicate: (query) => own(query.queryKey),
        refetchType: "none",
      });
      void queryClient.invalidateQueries({ predicate: (query) => !own(query.queryKey) });
    },
  });
}

export interface MoveVariables {
  dealId: number;
  dealName: string;
  stage: Stage;
  position: number;
}

/**
 * A board move. The cached board changes first, so the card and totals move at once
 * (PIPE-2); it goes back if the save fails (PIPE-4).
 */
export function useMoveDeal(onFailed: (variables: MoveVariables) => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["move"],
    mutationFn: ({ dealId, stage, position }: MoveVariables) =>
      api.post<MoveResult>(`/deals/${dealId}/move`, { stage, position }),
    onMutate: async ({ dealId, stage, position }) => {
      await queryClient.cancelQueries({ queryKey: keys.pipeline });
      const previous = queryClient.getQueryData<Pipeline>(keys.pipeline);
      if (previous)
        queryClient.setQueryData(keys.pipeline, applyMove(previous, dealId, stage, position));
      return { previous };
    },
    onError: (_error, variables, context) => {
      if (context?.previous) queryClient.setQueryData(keys.pipeline, context.previous);
      onFailed(variables);
    },
    onSettled: () => {
      // Refresh once the last of several quick moves has finished, so the board doesn't jump.
      if (queryClient.isMutating({ mutationKey: ["move"] }) <= 1) {
        return queryClient.invalidateQueries();
      }
    },
  });
}
