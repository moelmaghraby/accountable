import type { ColumnDef } from "@tanstack/react-table";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { formatMoney } from "../lib/money";
import { renderWithProviders } from "../test/render";
import { DataTable, orderSort, textSort } from "./DataTable";
import { EmptyState } from "./EmptyState";

interface Person {
  id: number;
  name: string;
  city: string | null;
  value: number;
}

const people: Person[] = Array.from({ length: 30 }, (_, index) => ({
  id: index + 1,
  name: `Person ${String(index + 1).padStart(2, "0")}`,
  city: index % 5 === 0 ? null : ["Lisbon", "oslo", "Berlin"][index % 3],
  value: (index % 7) * 1000_00,
}));
people[28].name = "Zed Quigley";

const columns: ColumnDef<Person, unknown>[] = [
  { id: "name", accessorKey: "name", header: "Name", sortingFn: textSort },
  {
    id: "city",
    accessorFn: (row) => row.city ?? undefined,
    header: "City",
    sortingFn: textSort,
    cell: (c) => c.row.original.city ?? "",
  },
  {
    id: "value",
    accessorKey: "value",
    header: "Value",
    meta: { numeric: true },
    cell: (c) => formatMoney(c.row.original.value),
  },
];

function renderTable(
  route = "/",
  rows = people,
  handlers = { onEdit: vi.fn(), onDelete: vi.fn() },
) {
  renderWithProviders(
    <DataTable
      label="People"
      rows={rows}
      columns={columns}
      searchText={(row) => `${row.name} ${row.city ?? ""}`}
      noun={{ singular: "person", plural: "people" }}
      defaultSort={{ id: "name", desc: false }}
      rowName={(row) => row.name}
      {...handlers}
      empty={<EmptyState message="No people yet." />}
    />,
    { route },
  );
  return handlers;
}

function names() {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0].textContent);
}

function cities() {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[1].textContent);
}

test("search matches any part of a searched column, ignoring case, beyond the current page", async () => {
  renderTable();
  expect(screen.queryByText("Zed Quigley")).not.toBeInTheDocument();
  await userEvent.type(screen.getByRole("searchbox", { name: "Search people" }), "QUIG");
  expect(names()).toEqual(["Zed Quigley"]);
  expect(screen.getByText("Showing 1–1 of 1")).toBeInTheDocument();
  await userEvent.clear(screen.getByRole("searchbox"));
  await userEvent.type(screen.getByRole("searchbox"), "OSLO");
  expect(names().length).toBeGreaterThan(5);
});

test("clicking a heading sorts, clicking again reverses, and empty values go last", async () => {
  renderTable();
  const cityHeading = screen.getByRole("columnheader", { name: /City/ });
  expect(screen.getByRole("columnheader", { name: /Name/ })).toHaveAttribute(
    "aria-sort",
    "ascending",
  );
  expect(cityHeading).toHaveAttribute("aria-sort", "none");

  await userEvent.selectOptions(screen.getByLabelText("Rows per page"), "50");
  await userEvent.click(within(cityHeading).getByRole("button"));
  expect(cityHeading).toHaveAttribute("aria-sort", "ascending");
  let shown = cities();
  expect(shown[0]).toBe("Berlin");
  expect(shown.at(-1)).toBe("");
  expect(shown.indexOf("oslo")).toBeGreaterThan(shown.lastIndexOf("Lisbon"));

  await userEvent.click(within(cityHeading).getByRole("button"));
  expect(cityHeading).toHaveAttribute("aria-sort", "descending");
  shown = cities();
  expect(shown[0]).toBe("oslo");
  expect(shown.at(-1)).toBe("");
});

test("money sorts by value", async () => {
  renderTable("/?size=50");
  await userEvent.click(screen.getByRole("button", { name: /Value/ }));
  const values = screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[2].textContent);
  expect(values[0]).toBe("$0");
  expect(values.at(-1)).toBe("$6,000");
});

test("the count line and page sizes", async () => {
  renderTable();
  expect(screen.getByText("Showing 1–25 of 30")).toBeInTheDocument();
  expect(names()).toHaveLength(25);
  await userEvent.click(screen.getByRole("button", { name: /Next/ }));
  expect(screen.getByText("Showing 26–30 of 30")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Next/ })).toBeDisabled();
  await userEvent.click(screen.getByRole("button", { name: "Previous" }));
  expect(screen.getByText("Showing 1–25 of 30")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
  await userEvent.click(screen.getByRole("button", { name: /Next/ }));
  await userEvent.selectOptions(screen.getByLabelText("Rows per page"), "100");
  expect(screen.getByText("Showing 1–30 of 30")).toBeInTheDocument();
  expect(screen.getByLabelText("Rows per page")).toHaveDisplayValue("100");
});

test("search, sort and page size are read from and written to the address", async () => {
  renderTable("/?q=person&sort=value&dir=desc&size=50");
  expect(screen.getByRole("searchbox")).toHaveValue("person");
  expect(screen.getByRole("columnheader", { name: /Value/ })).toHaveAttribute(
    "aria-sort",
    "descending",
  );
  expect(screen.getByLabelText("Rows per page")).toHaveDisplayValue("50");

  await userEvent.clear(screen.getByRole("searchbox"));
  await userEvent.type(screen.getByRole("searchbox"), "zed");
  await userEvent.click(screen.getByRole("button", { name: /Name/ }));
  const location = screen.getByTestId("location").textContent!;
  expect(location).toContain("q=zed");
  expect(location).toContain("size=50");
  expect(location).not.toContain("sort=");
});

test("a search with no matches says so and offers to clear it", async () => {
  renderTable();
  await userEvent.type(screen.getByRole("searchbox"), "smth");
  expect(screen.getByText('No people match "smth".')).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Clear search" }));
  expect(names()).toHaveLength(25);
});

test("no rows at all shows the empty state", () => {
  renderTable("/", []);
  expect(screen.getByText("No people yet.")).toBeInTheDocument();
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
});

test("each row has a menu with Edit and Delete for that row", async () => {
  const { onEdit, onDelete } = renderTable();
  await userEvent.click(screen.getByRole("button", { name: "Actions for Person 01" }));
  await userEvent.click(await screen.findByRole("menuitem", { name: "Edit" }));
  expect(onEdit).toHaveBeenCalledWith(people[0]);
  await userEvent.click(screen.getByRole("button", { name: "Actions for Person 02" }));
  await userEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  expect(onDelete).toHaveBeenCalledWith(people[1]);
});

interface Task {
  id: number;
  name: string;
  size: string;
  note: string;
}

const tasks: Task[] = [
  { id: 1, name: "Paint", size: "large", note: "Two coats" },
  { id: 2, name: "Dust", size: "small", note: "Shelves" },
  { id: 3, name: "Sweep", size: "medium", note: "Hall" },
];

const taskColumns: ColumnDef<Task, unknown>[] = [
  { id: "name", accessorKey: "name", header: "Name", sortingFn: textSort },
  {
    id: "size",
    accessorKey: "size",
    header: "Size",
    sortingFn: orderSort(["small", "medium", "large"]),
  },
  { id: "note", accessorKey: "note", header: "Note", enableSorting: false },
];

function renderTasks(filter?: (task: Task) => boolean) {
  renderWithProviders(
    <DataTable
      label="Tasks"
      rows={tasks}
      columns={taskColumns}
      searchText={(row) => row.name}
      noun={{ singular: "task", plural: "tasks" }}
      defaultSort={{ id: "size", desc: false }}
      filter={filter}
      rowName={(row) => row.name}
      onEdit={() => {}}
      onDelete={() => {}}
      empty={<EmptyState message="No tasks yet." />}
    />,
  );
}

test("a column can sort by a fixed order rather than A to Z", () => {
  renderTasks();
  expect(names()).toEqual(["Dust", "Sweep", "Paint"]);
});

test("a column that can't be sorted has a plain heading", () => {
  renderTasks();
  const note = screen.getByRole("columnheader", { name: "Note" });
  expect(note).not.toHaveAttribute("aria-sort");
  expect(within(note).queryByRole("button")).not.toBeInTheDocument();
});

test("filters from the address leave out the rows they don't match", () => {
  renderTasks((task) => task.size !== "small");
  expect(names()).toEqual(["Sweep", "Paint"]);
});

test("filters that match nothing say so, with no search to clear", () => {
  renderTasks(() => false);
  expect(screen.getByText("No tasks match these filters.")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Clear search" })).not.toBeInTheDocument();
});

test("fast typing in the search box keeps every character, and the address follows", async () => {
  renderTable();
  const box = screen.getByRole("searchbox");
  await userEvent.type(box, "keyboard-only renewal", { delay: null });
  expect(box).toHaveValue("keyboard-only renewal");
  expect(screen.getByTestId("location").textContent).toContain("q=keyboard-only+renewal");
});

test("the box follows the address while it isn't being typed in", async () => {
  renderTable("/?q=ana");
  expect(screen.getByRole("searchbox")).toHaveValue("ana");
  await userEvent.click(screen.getByRole("button", { name: "Clear the search box" }));
  expect(screen.getByRole("searchbox")).toHaveValue("");
});
