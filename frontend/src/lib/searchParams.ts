import { useCallback } from "react";
import { useNavigate } from "react-router-dom";

/**
 * Change some of the address's search parameters, keeping the rest.
 *
 * Each change starts from window.location, not from React Router's search params: the
 * router updates its location in a transition, so a component can still hold the old
 * params when the next change arrives, and building on them would drop the earlier change
 * (choosing a status filter, then typing in the search box, lost the status).
 */
export function useUpdateSearchParams() {
  const navigate = useNavigate();
  return useCallback(
    (changes: Record<string, string | null>, { resetPage = false } = {}) => {
      const next = new URLSearchParams(window.location.search);
      for (const [key, value] of Object.entries(changes)) {
        if (value === null || value === "") next.delete(key);
        else next.set(key, value);
      }
      if (resetPage) next.delete("page");
      const search = next.toString();
      navigate({ search: search ? `?${search}` : "" }, { replace: true });
    },
    [navigate],
  );
}
