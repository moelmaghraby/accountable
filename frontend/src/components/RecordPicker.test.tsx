import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { renderWithProviders } from "../test/render";
import { RecordPicker } from "./RecordPicker";

const contacts = [
  { id: 1, name: "Maria Lopez" },
  { id: 2, name: "James Whitaker" },
  { id: 3, name: "Priya Shah" },
  { id: 4, name: "Daniel Okafor" },
];

function Harness({
  initial = null,
  preferredIds,
}: {
  initial?: number | null;
  preferredIds?: number[];
}) {
  const [value, setValue] = useState<number | null>(initial);
  return (
    <>
      <span id="contact-label">Main contact</span>
      <RecordPicker
        id="contact"
        noun="contact"
        value={value}
        onChange={setValue}
        options={contacts}
        preferred={
          preferredIds ? { label: "Contacts at Brightwater", ids: preferredIds } : undefined
        }
        othersLabel="Other contacts"
      />
      <output data-testid="value">{String(value)}</output>
    </>
  );
}

test("typing filters, and arrow keys and Enter choose", async () => {
  renderWithProviders(<Harness />);
  const trigger = screen.getByRole("button", { name: /Main contact/ });
  expect(trigger).toHaveTextContent("None");
  trigger.focus();
  await userEvent.keyboard("{Enter}");
  const search = await screen.findByRole("combobox", { name: "Search contacts" });
  await waitFor(() => expect(search).toHaveFocus());
  await userEvent.keyboard("pri");
  expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Priya Shah"]);
  await userEvent.keyboard("{Enter}");
  expect(screen.getByTestId("value")).toHaveTextContent("3");
  expect(screen.getByRole("button", { name: /Main contact/ })).toHaveTextContent("Priya Shah");
});

test("arrow keys move through the list", async () => {
  renderWithProviders(<Harness />);
  await userEvent.click(screen.getByRole("button", { name: /Main contact/ }));
  await screen.findByRole("combobox");
  await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");
  expect(screen.getByTestId("value")).toHaveTextContent("2");
});

test('"None" clears the choice', async () => {
  renderWithProviders(<Harness initial={2} />);
  await userEvent.click(screen.getByRole("button", { name: /Main contact/ }));
  await userEvent.click(await screen.findByRole("option", { name: "None" }));
  expect(screen.getByTestId("value")).toHaveTextContent("null");
});

test("a preferred group is listed first", async () => {
  renderWithProviders(<Harness preferredIds={[3, 4]} />);
  await userEvent.click(screen.getByRole("button", { name: /Main contact/ }));
  await screen.findByRole("combobox");
  expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
    "None",
    "Priya Shah",
    "Daniel Okafor",
    "Maria Lopez",
    "James Whitaker",
  ]);
  expect(screen.getByText("Contacts at Brightwater")).toBeInTheDocument();
  expect(screen.getByText("Other contacts")).toBeInTheDocument();
});
