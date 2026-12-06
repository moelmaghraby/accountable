import { act, screen } from "@testing-library/react";
import { jsonResponse, mockFetch, renderWithProviders } from "../../test/render";
import { OrganizationsPage } from "./OrganizationsPage";

test("a failed refresh keeps the table that already loaded", async () => {
  let fail = false;
  const row = {
    id: 1,
    name: "Northwind Traders",
    website: null,
    industry: null,
    notes: null,
    created_at: "2026-12-01T10:00:00+00:00",
    updated_at: "2026-12-01T10:00:00+00:00",
    contact_count: 0,
    open_deal_count: 0,
    open_value_cents: 0,
  };
  const calls = mockFetch({ "GET /organizations": () => (fail ? jsonResponse(500, {}) : [row]) });
  const { queryClient } = renderWithProviders(<OrganizationsPage />);
  expect(await screen.findByText("Northwind Traders")).toBeInTheDocument();

  fail = true;
  await act(() => queryClient.refetchQueries());
  expect(calls).toHaveLength(2);
  expect(queryClient.getQueryCache().getAll()[0].state.status).toBe("error");
  // Let TanStack Query pass the error to the page; it notifies on a timer.
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
  expect(screen.getByText("Northwind Traders")).toBeInTheDocument();
  expect(screen.queryByText("Couldn't load organizations.")).not.toBeInTheDocument();
});
