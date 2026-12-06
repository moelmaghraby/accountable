import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { deal, pipeline } from "../../test/factories";
import { jsonResponse, mockFetch, renderWithProviders } from "../../test/render";
import { PipelinePage } from "./PipelinePage";

const board = pipeline([
  deal("new", { name: "Clinic rollout", value_cents: 1_000_000 }),
  deal("proposal", { name: "Fleet upgrade", value_cents: 2_000_000 }),
  deal("won", { name: "Signed renewal", value_cents: 5_000_000 }),
]);

type Handlers = Parameters<typeof mockFetch>[0];

function renderPipelinePage(handlers: Handlers = {}) {
  const calls = mockFetch({
    "GET /pipeline": () => board,
    "GET /organizations": () => [],
    "GET /contacts": () => [],
    ...handlers,
  });
  renderWithProviders(<PipelinePage />);
  return calls;
}

function tile(label: string) {
  return screen.getByText(label, { selector: "dt" }).nextElementSibling as HTMLElement;
}

test("the header totals the open deals, leaving out closed ones", async () => {
  renderPipelinePage();
  await screen.findByRole("heading", { name: /Proposal/ });
  expect(tile("Open deals")).toHaveTextContent("2");
  expect(tile("Total value")).toHaveTextContent("$30,000");
  // $10,000 at 10% and $20,000 at 50%.
  expect(tile("Expected revenue")).toHaveTextContent("$11,000");
  expect(document.title).toBe("Pipeline · Accountable");
});

test("shows the six stages with their cards", async () => {
  renderPipelinePage();
  const headings = await screen.findAllByRole("heading", { level: 2 });
  expect(headings.map((heading) => heading.firstChild?.textContent)).toEqual([
    "New",
    "Qualified",
    "Proposal",
    "Negotiation",
    "Won",
    "Lost",
  ]);
  const proposal = screen.getByRole("region", { name: /Proposal/ });
  expect(within(proposal).getByRole("link", { name: /Fleet upgrade/ })).toBeInTheDocument();
});

test("while the pipeline loads there are no totals yet", () => {
  renderPipelinePage({ "GET /pipeline": () => new Promise(() => {}) });
  expect(screen.getByText("Loading the pipeline.")).toBeInTheDocument();
  expect(screen.queryByText("Open deals")).not.toBeInTheDocument();
});

test("a pipeline that couldn't load can be tried again", async () => {
  let attempts = 0;
  renderPipelinePage({
    "GET /pipeline": () => {
      attempts += 1;
      return attempts === 1 ? jsonResponse(500, { detail: "Server error" }) : board;
    },
  });
  expect(await screen.findByText("Couldn't load the pipeline.")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("link", { name: /Fleet upgrade/ })).toBeInTheDocument();
});

test("New deal opens the form at the first stage, and closing it puts it away", async () => {
  renderPipelinePage();
  await userEvent.click(screen.getByRole("button", { name: "New deal" }));
  const dialog = await screen.findByRole("dialog", { name: "New deal" });
  expect(await within(dialog).findByRole("combobox", { name: /Stage/ })).toHaveValue("new");
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("a column's + opens the form at that column's stage", async () => {
  renderPipelinePage();
  await userEvent.click(await screen.findByRole("button", { name: "Add deal to Negotiation" }));
  const dialog = await screen.findByRole("dialog", { name: "New deal" });
  expect(await within(dialog).findByRole("combobox", { name: /Stage/ })).toHaveValue("negotiation");
});
