import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "../test/render";
import { NotFoundPage } from "./NotFoundPage";

test("says there's nothing at this address and names the tab", async () => {
  renderWithProviders(<NotFoundPage />, { route: "/deals/999" });
  expect(screen.getByRole("heading", { level: 1, name: "Not found" })).toBeInTheDocument();
  expect(screen.getByText(/It may have been deleted/)).toBeInTheDocument();
  await waitFor(() => expect(document.title).toBe("Not found · Accountable"));
});

test("offers a way back to the dashboard", async () => {
  renderWithProviders(<NotFoundPage />, { route: "/deals/999" });
  await userEvent.click(screen.getByRole("link", { name: "Go to the dashboard" }));
  expect(screen.getByTestId("location").textContent).toBe("/");
});
