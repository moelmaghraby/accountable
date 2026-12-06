import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { Toaster } from "sonner";
import { vi } from "vitest";
import { z } from "zod";
import { ApiError } from "../api/client";
import { EMAIL_PATTERN, MESSAGES } from "../lib/validation";
import { renderWithProviders } from "../test/render";
import { Field, fieldAria, TextInput } from "./Field";
import { FormDialog } from "./FormDialog";

const schema = z.object({
  name: z.string().trim().min(1, MESSAGES.name),
  email: z
    .string()
    .trim()
    .refine((v) => v === "" || EMAIL_PATTERN.test(v), MESSAGES.email),
});
type Values = z.input<typeof schema>;

function Harness({
  onSubmit,
  defaults = { name: "", email: "" },
}: {
  onSubmit: (v: Values, changed: string[]) => Promise<void>;
  defaults?: Values;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open form</button>
      <FormDialog<Values>
        open={open}
        onOpenChange={setOpen}
        title="New contact"
        submitLabel="Save contact"
        schema={schema}
        defaultValues={defaults}
        failureMessage="Couldn't save the contact. Try again."
        onSubmit={(values, changed) => onSubmit(values, changed as string[])}
      >
        {(form) => (
          <>
            <Field id="name" label="Name" required error={form.formState.errors.name?.message}>
              <TextInput
                {...form.register("name")}
                {...fieldAria("name", form.formState.errors.name?.message)}
              />
            </Field>
            <Field id="email" label="Email" error={form.formState.errors.email?.message}>
              <TextInput
                {...form.register("email")}
                {...fieldAria("email", form.formState.errors.email?.message)}
              />
            </Field>
          </>
        )}
      </FormDialog>
      <Toaster />
    </>
  );
}

async function openForm() {
  await userEvent.click(screen.getByRole("button", { name: "Open form" }));
  return screen.findByRole("dialog", { name: "New contact" });
}

test("focus starts on the first field, and Enter saves", async () => {
  const onSubmit = vi.fn(async () => {});
  renderWithProviders(<Harness onSubmit={onSubmit} />);
  await openForm();
  await waitFor(() => expect(screen.getByRole("textbox", { name: /Name/ })).toHaveFocus());
  expect(screen.getByText("Required")).toBeInTheDocument();
  await userEvent.keyboard("Ana Silva{Enter}");
  await waitFor(() =>
    expect(onSubmit).toHaveBeenCalledWith({ name: "Ana Silva", email: "" }, ["name"]),
  );
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("Escape on a changed form asks first", async () => {
  renderWithProviders(<Harness onSubmit={async () => {}} />);
  await openForm();
  await waitFor(() => expect(screen.getByRole("textbox", { name: /Name/ })).toHaveFocus());
  await userEvent.keyboard("Changed");
  await userEvent.keyboard("{Escape}");
  expect(
    await screen.findByRole("alertdialog", { name: "Discard your changes?" }),
  ).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Keep editing" }));
  expect(screen.getByRole("dialog", { name: "New contact" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  await userEvent.click(await screen.findByRole("button", { name: "Discard changes" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("Escape on an unchanged form closes it and focus returns to the opener", async () => {
  renderWithProviders(<Harness onSubmit={async () => {}} />);
  await openForm();
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(screen.getByRole("button", { name: "Open form" })).toHaveFocus();
});

test("errors appear when a field is left and when saving", async () => {
  const onSubmit = vi.fn(async () => {});
  renderWithProviders(<Harness onSubmit={onSubmit} />);
  await openForm();
  await userEvent.tab(); // leave the name field empty
  expect(await screen.findByText(MESSAGES.name)).toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: /Name/ })).toHaveAttribute("aria-invalid", "true");
  await userEvent.type(screen.getByRole("textbox", { name: /Email/ }), "nope");
  await userEvent.click(screen.getByRole("button", { name: "Save contact" }));
  expect(await screen.findByText(MESSAGES.email)).toBeInTheDocument();
  expect(onSubmit).not.toHaveBeenCalled();
});

test("a 422 response puts each message under its field", async () => {
  const onSubmit = vi.fn(async () => {
    throw new ApiError(422, "Unprocessable", {
      email: "Enter an email address like name@company.com",
    });
  });
  renderWithProviders(<Harness onSubmit={onSubmit} />);
  await openForm();
  await userEvent.type(screen.getByRole("textbox", { name: /Name/ }), "Ana");
  await userEvent.click(screen.getByRole("button", { name: "Save contact" }));
  expect(await screen.findByText(MESSAGES.email)).toBeInTheDocument();
  expect(screen.getByRole("dialog")).toBeInTheDocument();
});

test("on edit, only changed fields are listed", async () => {
  const onSubmit = vi.fn(async () => {});
  renderWithProviders(
    <Harness onSubmit={onSubmit} defaults={{ name: "Ana", email: "ana@acme.com" }} />,
  );
  await openForm();
  const email = screen.getByRole("textbox", { name: /Email/ });
  await userEvent.clear(email);
  await userEvent.type(email, "ana@brightwater.com{Enter}");
  await waitFor(() =>
    expect(onSubmit).toHaveBeenCalledWith({ name: "Ana", email: "ana@brightwater.com" }, ["email"]),
  );
});

test("Cancel or the close button on an unchanged form closes it straight away", async () => {
  renderWithProviders(<Harness onSubmit={async () => {}} />);
  await openForm();
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  await openForm();
  await userEvent.click(screen.getByRole("button", { name: "Close" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("a 422 message that belongs to no field shows at the top of the form", async () => {
  const onSubmit = vi.fn(async () => {
    throw new ApiError(422, "Unprocessable", { organization_id: "That organization is gone" });
  });
  renderWithProviders(<Harness onSubmit={onSubmit} />);
  await openForm();
  await userEvent.type(screen.getByRole("textbox", { name: /Name/ }), "Ana{Enter}");
  expect(await screen.findByRole("alert")).toHaveTextContent("That organization is gone");
  expect(screen.getByRole("dialog")).toBeInTheDocument();
});

test("any other failure keeps the form open and says it couldn't save", async () => {
  const onSubmit = vi.fn(async () => {
    throw new ApiError(500, "Server error");
  });
  renderWithProviders(<Harness onSubmit={onSubmit} />);
  await openForm();
  await userEvent.type(screen.getByRole("textbox", { name: /Name/ }), "Ana{Enter}");
  expect(await screen.findByText("Couldn't save the contact. Try again.")).toBeInTheDocument();
  expect(screen.getByRole("dialog", { name: "New contact" })).toBeInTheDocument();
});
