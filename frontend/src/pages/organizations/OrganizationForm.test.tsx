import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import type { Organization } from "../../api/types";
import { mockFetch, renderWithProviders } from "../../test/render";
import { OrganizationForm } from "./OrganizationForm";

function organization(extra: Partial<Organization> = {}): Organization {
  return {
    id: 1,
    name: "Northwind Traders",
    website: null,
    industry: null,
    notes: null,
    created_at: "",
    updated_at: "",
    created_by: null,
    updated_by: null,
    ...extra,
  };
}

const existing = [
  organization({ id: 1, industry: "Retail" }),
  organization({ id: 2, industry: "Healthcare" }),
  organization({ id: 3, industry: "Retail" }),
  organization({ id: 4, industry: null }),
];

function requestBody(calls: ReturnType<typeof mockFetch>, method: string) {
  return calls.find((call) => call.method === method)?.body;
}

function renderNew() {
  const onSaved = vi.fn();
  const calls = mockFetch({
    "GET /organizations": () => existing,
    "POST /organizations": (body) => organization({ id: 50, ...(body as Partial<Organization>) }),
  });
  renderWithProviders(<OrganizationForm open onOpenChange={() => {}} onSaved={onSaved} />);
  return { calls, onSaved };
}

test("industry suggests each industry already in use once, in order", async () => {
  renderNew();
  const industry = screen.getByRole<HTMLInputElement>("combobox", { name: /Industry/ });
  const suggestions = industry.list;
  expect(suggestions).not.toBeNull();
  await waitFor(() =>
    expect(
      within(suggestions ?? document.body)
        .queryAllByRole("option", { hidden: true })
        .map((option) => option.getAttribute("value")),
    ).toEqual(["Healthcare", "Retail"]),
  );
});

test("a new organization saves trimmed values, with blanks as empty", async () => {
  const { calls, onSaved } = renderNew();
  expect(screen.getByRole("dialog", { name: "New organization" })).toBeInTheDocument();
  await userEvent.type(screen.getByRole("textbox", { name: /Name/ }), " Halcyon Health ");
  await userEvent.type(screen.getByRole("textbox", { name: /Website/ }), "halcyon.health");
  await userEvent.click(screen.getByRole("button", { name: "Save organization" }));

  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(requestBody(calls, "POST")).toEqual({
    name: "Halcyon Health",
    website: "halcyon.health",
    industry: null,
    notes: null,
  });
  expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ id: 50 }));
});

test("a website that isn't a web address is refused before anything is sent", async () => {
  const { calls } = renderNew();
  await userEvent.type(screen.getByRole("textbox", { name: /Name/ }), "Halcyon Health");
  await userEvent.type(screen.getByRole("textbox", { name: /Website/ }), "not a website");
  await userEvent.click(screen.getByRole("button", { name: "Save organization" }));
  expect(await screen.findByText("Enter a web address like company.com")).toBeVisible();
  expect(calls.some((call) => call.method === "POST")).toBe(false);
});

test("editing shows the saved values and sends only the fields that changed", async () => {
  const saved = organization({
    id: 7,
    name: "Brightwater Analytics",
    website: "brightwater.io",
    industry: "Analytics",
    notes: "Met at the summit.",
  });
  const onOpenChange = vi.fn();
  const calls = mockFetch({
    "GET /organizations": () => existing,
    "PATCH /organizations/7": (body) => ({ ...saved, ...(body as object) }),
  });
  renderWithProviders(<OrganizationForm open onOpenChange={onOpenChange} organization={saved} />);
  expect(screen.getByRole("dialog", { name: "Edit organization" })).toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: /Website/ })).toHaveValue("brightwater.io");
  expect(screen.getByRole("combobox", { name: /Industry/ })).toHaveValue("Analytics");

  const notes = screen.getByRole("textbox", { name: /Notes/ });
  expect(notes).toHaveValue("Met at the summit.");
  await userEvent.clear(notes);
  await userEvent.type(notes, "Renewal due in March.");
  await userEvent.click(screen.getByRole("button", { name: "Save organization" }));

  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  expect(requestBody(calls, "PATCH")).toEqual({ notes: "Renewal due in March." });
});
