import { render, screen } from "@testing-library/react";
import { Field, fieldAria, MoneyInput, PercentInput, TextArea } from "./Field";

test("a field labels its control and marks it required", () => {
  render(
    <Field id="notes" label="Notes" required>
      <TextArea id="notes" />
    </Field>,
  );
  expect(screen.getByRole("textbox", { name: /Notes/ })).toBeInTheDocument();
  expect(screen.getByText("Required")).toBeInTheDocument();
});

test("a hint shows until there is an error, which replaces it", () => {
  const { rerender } = render(
    <Field id="value" label="Value" hint="In US dollars">
      <MoneyInput {...fieldAria("value")} />
    </Field>,
  );
  expect(screen.getByText("In US dollars")).toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: "Value" })).not.toHaveAttribute("aria-invalid");

  rerender(
    <Field id="value" label="Value" hint="In US dollars" error="Enter a value of $0 or more">
      <MoneyInput {...fieldAria("value", "Enter a value of $0 or more")} />
    </Field>,
  );
  expect(screen.queryByText("In US dollars")).not.toBeInTheDocument();
  const input = screen.getByRole("textbox", { name: "Value" });
  expect(input).toHaveAttribute("aria-invalid", "true");
  expect(input).toHaveAccessibleDescription("Enter a value of $0 or more");
});

test("a group field labels its control by id rather than with a label element", () => {
  render(
    <Field id="kind" label="Type" asGroup>
      <div role="radiogroup" aria-labelledby="kind-label" />
    </Field>,
  );
  expect(screen.getByRole("radiogroup", { name: "Type" })).toBeInTheDocument();
});

test("the percent input takes a number", () => {
  render(
    <Field id="probability" label="Probability">
      <PercentInput {...fieldAria("probability")} defaultValue="40" />
    </Field>,
  );
  const input = screen.getByRole("textbox", { name: "Probability" });
  expect(input).toHaveValue("40");
  expect(input).toHaveAttribute("inputmode", "numeric");
});
