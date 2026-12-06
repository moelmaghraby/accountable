import { render, screen } from "@testing-library/react";
import { PageHeader, usePageTitle } from "./PageHeader";

function TitledPage({ title }: { title: string }) {
  usePageTitle(title);
  return null;
}

test("the page header shows the title, description and action", () => {
  render(
    <PageHeader
      title="Contacts"
      description="Everyone you work with."
      action={<button>Add</button>}
    />,
  );
  expect(screen.getByRole("heading", { level: 1, name: "Contacts" })).toBeInTheDocument();
  expect(screen.getByText("Everyone you work with.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Add" })).toBeInTheDocument();
});

test("the page header works with only a title", () => {
  render(<PageHeader title="Pipeline" />);
  expect(screen.getByRole("heading", { name: "Pipeline" })).toBeInTheDocument();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

test("the browser tab names the page, or just the app when there's no title", () => {
  const { rerender } = render(<TitledPage title="Deals" />);
  expect(document.title).toBe("Deals · Accountable");
  rerender(<TitledPage title="" />);
  expect(document.title).toBe("Accountable");
});
