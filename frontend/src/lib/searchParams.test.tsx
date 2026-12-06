import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "../test/render";
import { useUpdateSearchParams } from "./searchParams";

function Controls() {
  const update = useUpdateSearchParams();
  return (
    <>
      <button onClick={() => update({ status: "lead" })}>Leads</button>
      <button onClick={() => update({ q: "ana" }, { resetPage: true })}>Search</button>
      <button onClick={() => update({ status: null, q: "" })}>Clear</button>
    </>
  );
}

function location() {
  return screen.getByTestId("location").textContent;
}

test("a change keeps the address's other parameters", async () => {
  renderWithProviders(<Controls />, { route: "/contacts?sort=name" });
  await userEvent.click(screen.getByRole("button", { name: "Leads" }));
  expect(location()).toBe("/contacts?sort=name&status=lead");
  await userEvent.click(screen.getByRole("button", { name: "Search" }));
  expect(location()).toBe("/contacts?sort=name&status=lead&q=ana");
});

test("resetPage goes back to the first page", async () => {
  renderWithProviders(<Controls />, { route: "/contacts?page=3" });
  await userEvent.click(screen.getByRole("button", { name: "Search" }));
  expect(location()).toBe("/contacts?q=ana");
});

test("null and empty values remove their parameter", async () => {
  renderWithProviders(<Controls />, { route: "/contacts?status=lead&q=ana" });
  await userEvent.click(screen.getByRole("button", { name: "Clear" }));
  expect(location()).toBe("/contacts");
});

test("changes replace the history entry instead of adding one", async () => {
  renderWithProviders(<Controls />, { route: "/contacts" });
  const length = window.history.length;
  await userEvent.click(screen.getByRole("button", { name: "Leads" }));
  expect(window.history.length).toBe(length);
});
