import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { LoadState } from "./LoadState";

test("while loading, it says what is loading", () => {
  render(<LoadState what="the contacts" />);
  expect(screen.getByText("Loading the contacts.")).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("when loading failed, it says so and offers to try again", async () => {
  const onRetry = vi.fn();
  render(<LoadState what="the contacts" error={new Error("down")} onRetry={onRetry} />);
  expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load the contacts.");
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(onRetry).toHaveBeenCalledOnce();
});

test("without a retry, a failure offers no button", () => {
  render(<LoadState what="the deal" error={new Error("down")} />);
  expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load the deal.");
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
