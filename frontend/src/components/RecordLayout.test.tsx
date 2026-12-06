import { render, screen, within } from "@testing-library/react";
import {
  DetailList,
  DetailsActions,
  DetailsHeader,
  Figures,
  LinkedList,
  RecordLayout,
} from "./RecordLayout";

test("a record page shows its details beside its main content", () => {
  render(
    <RecordLayout details={<p>About Maria</p>}>
      <p>Maria's timeline</p>
    </RecordLayout>,
  );
  expect(screen.getByText("About Maria")).toBeInTheDocument();
  expect(screen.getByText("Maria's timeline")).toBeInTheDocument();
});

test("a detail list pairs each label with its value, and says when one is not set", () => {
  render(
    <DetailList
      items={[
        { label: "Email", value: "maria@acme.com" },
        { label: "Phone", value: null },
        { label: "Value", value: "$12,500", mono: true },
      ]}
    />,
  );
  const [email, phone, value] = screen.getAllByRole("definition");
  expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual([
    "Email",
    "Phone",
    "Value",
  ]);
  expect(value).toHaveTextContent("$12,500");
  expect(email).toHaveTextContent("maria@acme.com");
  expect(phone).toHaveTextContent("Not set");
});

test("the details header shows the eyebrow, the title as the page heading and any badges", () => {
  render(<DetailsHeader eyebrow="Contact" title="Maria Lopez" badges={<span>Customer</span>} />);
  expect(screen.getByText("Contact")).toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 1, name: "Maria Lopez" })).toBeInTheDocument();
  expect(screen.getByText("Customer")).toBeInTheDocument();
});

test("the details header works without badges", () => {
  render(<DetailsHeader eyebrow="Deal" title="Fleet upgrade" />);
  expect(screen.getByRole("heading", { name: "Fleet upgrade" })).toBeInTheDocument();
});

test("details actions, figures and linked lists show what they're given", () => {
  render(
    <>
      <DetailsActions>
        <button>Edit</button>
      </DetailsActions>
      <Figures
        items={[
          { label: "Value", value: "$12,500" },
          { label: "Expected", value: "$6,250" },
        ]}
      />
      <LinkedList>
        <li>Fleet upgrade</li>
      </LinkedList>
    </>,
  );
  expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument();
  expect(screen.getByText("Value").nextSibling).toHaveTextContent("$12,500");
  expect(screen.getByText("Expected").nextSibling).toHaveTextContent("$6,250");
  expect(within(screen.getByRole("list")).getByRole("listitem")).toHaveTextContent("Fleet upgrade");
});
