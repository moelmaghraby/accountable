import { render, screen } from "@testing-library/react";
import { CountChip, LateBadge, StageBadge, StatusBadge } from "./Badge";

test("a stage badge names the stage next to its color", () => {
  render(<StageBadge stage="negotiation" />);
  expect(screen.getByText("Negotiation")).toBeInTheDocument();
});

test("a status badge names the status", () => {
  render(<StatusBadge status="customer" />);
  expect(screen.getByText("Customer")).toBeInTheDocument();
});

test("the late badge says Late", () => {
  render(<LateBadge />);
  expect(screen.getByText("Late")).toBeInTheDocument();
});

test("a count chip shows its count and can be read out with a label", () => {
  render(<CountChip count={3} alert label="3 overdue" />);
  expect(screen.getByLabelText("3 overdue")).toHaveTextContent("3");
});
