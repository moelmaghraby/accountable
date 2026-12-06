import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { deal } from "../../test/factories";
import { jsonResponse, mockFetch, renderWithProviders } from "../../test/render";
import { StageControl } from "./StageControl";

const fleetUpgrade = deal("qualified", { id: 5, name: "Fleet upgrade" });

function renderControl(respond: (body: unknown) => unknown = (body) => body) {
  const calls = mockFetch({ "PATCH /deals/5": respond });
  renderWithProviders(
    <>
      <StageControl deal={fleetUpgrade} />
      <Toaster />
    </>,
  );
  return calls;
}

async function chooseStage(label: string) {
  await userEvent.click(screen.getByRole("combobox", { name: "Stage" }));
  await userEvent.click(await screen.findByRole("option", { name: label }));
}

test("shows the deal's current stage", () => {
  renderControl();
  expect(screen.getByRole("combobox", { name: "Stage" })).toHaveTextContent("Qualified");
});

test("lists all six stages", async () => {
  renderControl();
  await userEvent.click(screen.getByRole("combobox", { name: "Stage" }));
  const options = await screen.findAllByRole("option");
  expect(options.map((option) => option.textContent)).toEqual([
    "New",
    "Qualified",
    "Proposal",
    "Negotiation",
    "Won",
    "Lost",
  ]);
});

test("choosing another stage saves it and confirms the move", async () => {
  const calls = renderControl();
  await chooseStage("Proposal");
  expect(await screen.findByText("Deal moved to Proposal")).toBeInTheDocument();
  expect(calls).toEqual([{ method: "PATCH", path: "/deals/5", body: { stage: "proposal" } }]);
});

test("choosing the current stage saves nothing", async () => {
  const calls = renderControl();
  await chooseStage("Qualified");
  expect(screen.queryByRole("option")).not.toBeInTheDocument();
  expect(calls).toEqual([]);
});

test("a failed save says the deal couldn't be moved", async () => {
  renderControl(() => jsonResponse(500, { detail: "Server error" }));
  await chooseStage("Won");
  expect(await screen.findByText("Couldn't move Fleet upgrade. Try again.")).toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole("combobox", { name: "Stage" })).toBeEnabled());
});
