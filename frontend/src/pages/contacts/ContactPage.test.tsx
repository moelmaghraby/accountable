import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ContactDetail, DealSummary } from "../../api/types";
import { activity, contact, MARIA, SAM } from "../../test/factories";
import { jsonResponse, mockFetch, renderWithProviders } from "../../test/render";
import { ContactPage } from "./ContactPage";

function contactDetail(extra: Partial<ContactDetail> = {}): ContactDetail {
  return {
    ...contact({ id: 5, name: "Maria Lopez", status: "qualified" }),
    organization: null,
    deals: [],
    ...extra,
  };
}

const renewal: DealSummary = {
  id: 31,
  name: "Brightwater renewal",
  stage: "proposal",
  value_cents: 1_250_000,
  probability: 50,
  close_date: null,
  is_late: false,
};

const maria = contactDetail({
  job_title: "Head of Operations",
  email: "maria@brightwater.io",
  phone: "555-0101",
  organization_id: 1,
  organization_name: "Brightwater Analytics",
  organization: { id: 1, name: "Brightwater Analytics" },
  deals: [renewal],
});

function renderContact(
  handlers: Record<string, (body: unknown) => unknown>,
  route = "/contacts/5",
) {
  const calls = mockFetch({
    "GET /contacts/5/timeline": () => [],
    ...handlers,
  });
  renderWithProviders(<ContactPage />, { route, path: "/contacts/:id" });
  return calls;
}

function detail(label: string) {
  const term = screen.getByText(label, { selector: "dt" });
  const value = term.nextElementSibling;
  if (!(value instanceof HTMLElement)) throw new Error(`No value for ${label}`);
  return value;
}

test("shows the contact's details, organization, deals and timeline (CON-3)", async () => {
  renderContact({
    "GET /contacts/5": () => maria,
    "GET /contacts/5/timeline": () => [activity({ description: "Called about the renewal" })],
  });
  expect(await screen.findByRole("heading", { name: "Maria Lopez" })).toBeInTheDocument();
  expect(document.title).toBe("Maria Lopez · Accountable");
  expect(screen.getByText("Qualified")).toBeInTheDocument();
  expect(detail("Job title")).toHaveTextContent("Head of Operations");
  expect(within(detail("Organization")).getByRole("link")).toHaveAttribute(
    "href",
    "/organizations/1",
  );
  expect(
    within(detail("Email")).getByRole("link", { name: "maria@brightwater.io" }),
  ).toHaveAttribute("href", "mailto:maria@brightwater.io");
  expect(detail("Phone")).toHaveTextContent("555-0101");
  expect(screen.getByRole("link", { name: "Brightwater renewal" })).toHaveAttribute(
    "href",
    "/deals/31",
  );
  expect(screen.getByText("Deals (1)")).toBeInTheDocument();
  expect(await screen.findByText("Called about the renewal")).toBeInTheDocument();
});

test("a contact with nothing optional set says so, and has no deals yet", async () => {
  renderContact({ "GET /contacts/5": () => contactDetail() });
  await screen.findByRole("heading", { name: "Maria Lopez" });
  for (const label of ["Job title", "Organization", "Email", "Phone"]) {
    expect(detail(label)).toHaveTextContent("Not set");
  }
  expect(screen.getByText("Maria Lopez isn't the main contact on any deal yet.")).toBeVisible();
});

test("its details end with who added it and who last changed it, and its timeline names who added each entry (CON-3, WHO-1)", async () => {
  renderContact({
    "GET /contacts/5": () =>
      contactDetail({
        created_by: SAM,
        updated_by: MARIA,
        updated_at: "2026-12-05T11:30:00+00:00",
      }),
    "GET /contacts/5/timeline": () => [
      activity({ description: "Called about the renewal", created_by: SAM }),
    ],
  });
  const heading = await screen.findByRole("heading", { name: "Maria Lopez" });
  expect(heading.closest("section")?.lastElementChild).toHaveTextContent(
    /^Added by Sam Lee on 3 Dec 2026\s*Last changed by Maria Lopez on 5 Dec 2026$/,
  );
  const entry = (await screen.findByText("Called about the renewal")).closest("li");
  expect(entry).not.toBeNull();
  expect(within(entry as HTMLElement).getByText("Sam Lee")).toBeInTheDocument();
});

test("sample data says when it was added, with no name (WHO-2)", async () => {
  renderContact({ "GET /contacts/5": () => contactDetail() });
  const heading = await screen.findByRole("heading", { name: "Maria Lopez" });
  expect(heading.closest("section")?.lastElementChild).toHaveTextContent(/^Added on 3 Dec 2026$/);
});

test("a contact that doesn't exist shows Not found", async () => {
  renderContact({ "GET /contacts/5": () => jsonResponse(404, { detail: "Not found" }) });
  expect(await screen.findByRole("heading", { name: "Not found" })).toBeInTheDocument();
});

test("an address that isn't a contact number shows Not found without asking the server", () => {
  const calls = renderContact({}, "/contacts/maria");
  expect(screen.getByRole("heading", { name: "Not found" })).toBeInTheDocument();
  expect(calls).toEqual([]);
});

test("if the contact can't load, Try again loads it", async () => {
  let fail = true;
  renderContact({
    "GET /contacts/5": () => (fail ? jsonResponse(500, {}) : maria),
  });
  expect(await screen.findByText("Couldn't load this contact.")).toBeInTheDocument();
  fail = false;
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("heading", { name: "Maria Lopez" })).toBeInTheDocument();
});

test("if only the timeline can't load, the contact shows and Try again loads the timeline", async () => {
  let fail = true;
  renderContact({
    "GET /contacts/5": () => maria,
    "GET /contacts/5/timeline": () =>
      fail ? jsonResponse(500, {}) : [activity({ description: "Sent the proposal" })],
  });
  expect(await screen.findByText("Couldn't load the timeline.")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Maria Lopez" })).toBeInTheDocument();
  fail = false;
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("Sent the proposal")).toBeInTheDocument();
});

test("Edit opens the contact's form, filled in", async () => {
  renderContact({
    "GET /contacts/5": () => maria,
    "GET /organizations": () => [{ id: 1, name: "Brightwater Analytics" }],
  });
  await userEvent.click(await screen.findByRole("button", { name: "Edit" }));
  const form = await screen.findByRole("dialog", { name: "Edit contact" });
  expect(within(form).getByRole("textbox", { name: /Name/ })).toHaveValue("Maria Lopez");
  await userEvent.click(within(form).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("New deal opens a deal with this contact as the main contact", async () => {
  renderContact({
    "GET /contacts/5": () => maria,
    "GET /organizations": () => [{ id: 1, name: "Brightwater Analytics" }],
    "GET /contacts": () => [maria],
  });
  await userEvent.click(await screen.findByRole("button", { name: "New deal" }));
  const form = await screen.findByRole("dialog", { name: "New deal" });
  await waitFor(() =>
    expect(within(form).getByRole("button", { name: /Main contact/ })).toHaveTextContent(
      "Maria Lopez",
    ),
  );
  expect(within(form).getByRole("button", { name: /Organization/ })).toHaveTextContent(
    "Brightwater Analytics",
  );
  await userEvent.click(within(form).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("deleting the contact asks first, then goes back to the contacts list (DEL-2)", async () => {
  const calls = renderContact({
    "GET /contacts/5": () => maria,
    "GET /contacts/5/delete-impact": () => ({ activities: 2, deals: 1 }),
    "DELETE /contacts/5": () => new Response(null, { status: 204 }),
  });
  await userEvent.click(await screen.findByRole("button", { name: "Delete" }));
  const confirm = await screen.findByRole("alertdialog", { name: "Delete Maria Lopez?" });
  expect(
    await within(confirm).findByText(/This contact's 2 activities will be deleted/),
  ).toBeVisible();
  await userEvent.click(within(confirm).getByRole("button", { name: "Delete contact" }));

  await waitFor(() => expect(screen.getByTestId("location").textContent).toBe("/contacts"));
  expect(calls.some((call) => call.method === "DELETE" && call.path === "/contacts/5")).toBe(true);
});
