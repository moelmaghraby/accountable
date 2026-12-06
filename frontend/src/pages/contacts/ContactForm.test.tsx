import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import type { Contact } from "../../api/types";
import { contact } from "../../test/factories";
import { jsonResponse, mockFetch, renderWithProviders } from "../../test/render";
import { ContactForm } from "./ContactForm";

const organizations = [
  { id: 1, name: "Brightwater Analytics" },
  { id: 2, name: "Halcyon Health" },
];

function requestBody(calls: ReturnType<typeof mockFetch>, method: string) {
  return calls.find((call) => call.method === method)?.body;
}

function renderNewContact(props: Partial<Parameters<typeof ContactForm>[0]> = {}) {
  const onSaved = vi.fn();
  const onOpenChange = vi.fn();
  const calls = mockFetch({
    "GET /organizations": () => organizations,
    "POST /contacts": (body) => contact({ id: 77, ...(body as Partial<Contact>) }),
  });
  renderWithProviders(
    <ContactForm open onOpenChange={onOpenChange} onSaved={onSaved} {...props} />,
  );
  return { calls, onSaved, onOpenChange };
}

test("a new contact starts as a lead and saves trimmed values, with blanks as empty", async () => {
  const { calls, onSaved, onOpenChange } = renderNewContact();
  expect(screen.getByRole("dialog", { name: "New contact" })).toBeInTheDocument();
  expect(screen.getByRole("combobox", { name: /Status/ })).toHaveValue("lead");

  await userEvent.type(screen.getByRole("textbox", { name: /Name/ }), "  Maria Lopez ");
  await userEvent.type(screen.getByRole("textbox", { name: /Job title/ }), "Head of Ops");
  await userEvent.click(screen.getByRole("button", { name: /Organization/ }));
  await userEvent.click(await screen.findByRole("option", { name: "Halcyon Health" }));
  await userEvent.selectOptions(screen.getByRole("combobox", { name: /Status/ }), "qualified");
  await userEvent.click(screen.getByRole("button", { name: "Save contact" }));

  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(requestBody(calls, "POST")).toEqual({
    name: "Maria Lopez",
    email: null,
    phone: null,
    job_title: "Head of Ops",
    organization_id: 2,
    status: "qualified",
  });
  expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ id: 77, name: "Maria Lopez" }));
  expect(onOpenChange).toHaveBeenCalledWith(false);
});

test("a new contact can start with an organization and status filled in", async () => {
  renderNewContact({ initial: { organization_id: 1, status: "customer" } });
  expect(screen.getByRole("combobox", { name: /Status/ })).toHaveValue("customer");
  await waitFor(() =>
    expect(screen.getByRole("button", { name: /Organization/ })).toHaveTextContent(
      "Brightwater Analytics",
    ),
  );
});

test("an email that isn't an address is refused before anything is sent", async () => {
  const { calls } = renderNewContact();
  await userEvent.type(screen.getByRole("textbox", { name: /Name/ }), "Maria Lopez");
  await userEvent.type(screen.getByRole("textbox", { name: /Email/ }), "maria-at-work");
  await userEvent.click(screen.getByRole("button", { name: "Save contact" }));
  expect(await screen.findByText("Enter an email address like name@company.com")).toBeVisible();
  expect(screen.getByRole("textbox", { name: /Email/ })).toHaveAttribute("aria-invalid", "true");
  expect(calls.some((call) => call.method === "POST")).toBe(false);
});

test("the server's message about the organization is shown on the organization picker", async () => {
  mockFetch({
    "GET /organizations": () => organizations,
    "POST /contacts": () =>
      jsonResponse(422, {
        detail: "Invalid",
        errors: { organization_id: "That organization no longer exists" },
      }),
  });
  renderWithProviders(<ContactForm open onOpenChange={() => {}} />);
  await userEvent.type(screen.getByRole("textbox", { name: /Name/ }), "Maria Lopez");
  await userEvent.click(screen.getByRole("button", { name: "Save contact" }));
  expect(await screen.findByText("That organization no longer exists")).toBeVisible();
  expect(screen.getByRole("button", { name: /Organization/ })).toHaveAccessibleDescription(
    "That organization no longer exists",
  );
});

function renderEdit(existing: Contact) {
  const calls = mockFetch({
    "GET /organizations": () => organizations,
    [`PATCH /contacts/${existing.id}`]: (body) => ({ ...existing, ...(body as object) }),
  });
  const onOpenChange = vi.fn();
  renderWithProviders(<ContactForm open onOpenChange={onOpenChange} contact={existing} />);
  return { calls, onOpenChange };
}

test("editing shows the saved values and sends only the fields that changed", async () => {
  const existing = contact({
    name: "James Whitaker",
    email: "james@halcyon.health",
    phone: "555-0101",
    job_title: "CTO",
    organization_id: 2,
    status: "customer",
  });
  const { calls, onOpenChange } = renderEdit(existing);
  expect(screen.getByRole("dialog", { name: "Edit contact" })).toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: /Email/ })).toHaveValue("james@halcyon.health");
  expect(screen.getByRole("textbox", { name: /Phone/ })).toHaveValue("555-0101");
  expect(screen.getByRole("combobox", { name: /Status/ })).toHaveValue("customer");

  const phone = screen.getByRole("textbox", { name: /Phone/ });
  await userEvent.clear(phone);
  await userEvent.click(screen.getByRole("button", { name: "Save contact" }));

  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  expect(requestBody(calls, "PATCH")).toEqual({ phone: null });
});

test("editing a contact with nothing optional set leaves those fields empty", () => {
  renderEdit(contact({ name: "Priya Shah" }));
  expect(screen.getByRole("textbox", { name: /Name/ })).toHaveValue("Priya Shah");
  expect(screen.getByRole("textbox", { name: /Email/ })).toHaveValue("");
  expect(screen.getByRole("textbox", { name: /Job title/ })).toHaveValue("");
  expect(screen.getByRole("button", { name: /Organization/ })).toHaveTextContent("None");
});
