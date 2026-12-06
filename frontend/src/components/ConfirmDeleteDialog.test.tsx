import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { jsonResponse, mockFetch, renderWithProviders } from "../test/render";
import { ConfirmDeleteDialog, deleteMessage, type DeleteTarget } from "./ConfirmDeleteDialog";

const org: DeleteTarget = { kind: "organization", id: 1, name: "Northwind Traders" };
const contact: DeleteTarget = { kind: "contact", id: 2, name: "Maria Lopez" };
const deal: DeleteTarget = { kind: "deal", id: 3, name: "Acme renewal" };

test("each record's sentence from DEL-1", () => {
  expect(deleteMessage(org, { contacts: 4, deals: 3 })).toEqual({
    title: "Delete Northwind Traders?",
    description: "Its 4 contacts and 3 deals will be kept, no longer linked to an organization.",
  });
  expect(deleteMessage(contact, { activities: 6, deals: 2 })).toEqual({
    title: "Delete Maria Lopez?",
    description:
      "This contact's 6 activities will be deleted. The 2 deals where they're the main contact will be kept, with no main contact.",
  });
  expect(deleteMessage(deal, { activities: 9 })).toEqual({
    title: "Delete Acme renewal?",
    description: "Its 9 activities, including stage changes, will be deleted.",
  });
  expect(
    deleteMessage({ kind: "activity", id: 4, activityKind: "call", occurredAt: "2026-12-03T10:00:00+00:00" }, undefined),
  ).toEqual({ title: "Delete this call from 3 Dec 2026?", description: "" });
});

test("parts with a count of zero are left out, and one is singular", () => {
  expect(deleteMessage(org, { contacts: 0, deals: 1 }).description).toBe(
    "Its 1 deal will be kept, no longer linked to an organization.",
  );
  expect(deleteMessage(org, { contacts: 0, deals: 0 }).description).toBe("");
  expect(deleteMessage(contact, { activities: 0, deals: 1 }).description).toBe(
    "The 1 deal where they're the main contact will be kept, with no main contact.",
  );
  expect(deleteMessage(contact, { activities: 1, deals: 0 }).description).toBe("This contact's 1 activity will be deleted.");
  expect(deleteMessage(deal, { activities: 0 }).description).toBe("");
});

test("loads the counts when it opens, with Cancel focused first", async () => {
  mockFetch({ "GET /organizations/1/delete-impact": () => ({ contacts: 4, deals: 3 }) });
  const onConfirm = vi.fn(async () => {});
  const onClose = vi.fn();
  renderWithProviders(<ConfirmDeleteDialog target={org} onClose={onClose} onConfirm={onConfirm} failureMessage="x" />);
  expect(await screen.findByRole("alertdialog", { name: "Delete Northwind Traders?" })).toBeInTheDocument();
  expect(
    await screen.findByText("Its 4 contacts and 3 deals will be kept, no longer linked to an organization."),
  ).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
  await userEvent.click(screen.getByRole("button", { name: "Delete organization" }));
  await waitFor(() => expect(onConfirm).toHaveBeenCalledWith(org));
  expect(onClose).toHaveBeenCalled();
});

test("if the counts can't load, it says so and won't delete until they do (DEL-1)", async () => {
  let fail = true;
  mockFetch({
    "GET /organizations/1/delete-impact": () => (fail ? jsonResponse(500, {}) : { contacts: 4, deals: 3 }),
  });
  const onConfirm = vi.fn(async () => {});
  renderWithProviders(<ConfirmDeleteDialog target={org} onClose={() => {}} onConfirm={onConfirm} failureMessage="x" />);
  expect(await screen.findByText(/Couldn't check what's linked to this record/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Delete organization" }));
  expect(onConfirm).not.toHaveBeenCalled();

  fail = false;
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(
    await screen.findByText("Its 4 contacts and 3 deals will be kept, no longer linked to an organization."),
  ).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Delete organization" }));
  await waitFor(() => expect(onConfirm).toHaveBeenCalledWith(org));
});
