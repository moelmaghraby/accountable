import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useContacts, useDelete } from "../../api/queries";
import type { Contact } from "../../api/types";
import { StatusBadge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { ConfirmDeleteDialog, type DeleteTarget } from "../../components/ConfirmDeleteDialog";
import { DataTable, orderSort, textSort } from "../../components/DataTable";
import { EmptyState } from "../../components/EmptyState";
import { LoadState } from "../../components/LoadState";
import { PageHeader, usePageTitle } from "../../components/PageHeader";
import { Panel } from "../../components/Panel";
import { STATUSES } from "../../lib/stages";
import { ContactForm } from "./ContactForm";
import { StatusFilter, useStatusFilter } from "./StatusFilter";

const columns: ColumnDef<Contact, unknown>[] = [
  {
    id: "name",
    accessorKey: "name",
    header: "Name",
    sortingFn: textSort,
    cell: ({ row }) => <Link to={`/contacts/${row.original.id}`}>{row.original.name}</Link>,
  },
  {
    id: "status",
    accessorKey: "status",
    header: "Status",
    sortingFn: orderSort(STATUSES),
    cell: ({ row }) => <StatusBadge status={row.original.status} />,
  },
  {
    id: "job_title",
    accessorFn: (c) => c.job_title ?? undefined,
    header: "Job title",
    sortingFn: textSort,
    cell: ({ row }) => row.original.job_title,
  },
  {
    id: "organization",
    accessorFn: (c) => c.organization_name ?? undefined,
    header: "Organization",
    sortingFn: textSort,
    cell: ({ row }) =>
      row.original.organization_id && (
        <Link to={`/organizations/${row.original.organization_id}`}>
          {row.original.organization_name}
        </Link>
      ),
  },
  {
    id: "email",
    accessorFn: (c) => c.email ?? undefined,
    header: "Email",
    sortingFn: textSort,
    cell: ({ row }) =>
      row.original.email && <a href={`mailto:${row.original.email}`}>{row.original.email}</a>,
  },
  {
    id: "phone",
    accessorFn: (c) => c.phone ?? undefined,
    header: "Phone",
    sortingFn: textSort,
    cell: ({ row }) => row.original.phone,
  },
];

const searchText = (c: Contact) =>
  `${c.name} ${c.email ?? ""} ${c.phone ?? ""} ${c.job_title ?? ""} ${c.organization_name ?? ""}`;

export function ContactsPage() {
  usePageTitle("Contacts");
  const contacts = useContacts();
  const [status] = useStatusFilter();
  const [editing, setEditing] = useState<Contact | "new" | null>(null);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);
  const remove = useDelete("contacts");
  const filter = useCallback((c: Contact) => !status || c.status === status, [status]);
  const rowName = useCallback((c: Contact) => c.name, []);
  const onDelete = useCallback(
    (c: Contact) => setDeleting({ kind: "contact", id: c.id, name: c.name }),
    [],
  );

  return (
    <>
      <PageHeader
        title="Contacts"
        description="The people you talk to, from first contact to customer."
        action={
          <Button variant="primary" icon={Plus} onClick={() => setEditing("new")}>
            New contact
          </Button>
        }
      />
      {contacts.data === undefined ? (
        <LoadState what="contacts" error={contacts.error} onRetry={() => contacts.refetch()} />
      ) : (
        <Panel>
          <DataTable
            label="Contacts"
            rows={contacts.data}
            columns={columns}
            searchText={searchText}
            noun={{ singular: "contact", plural: "contacts" }}
            defaultSort={{ id: "name", desc: false }}
            filter={filter}
            rowName={rowName}
            onEdit={setEditing}
            onDelete={onDelete}
            toolbar={<StatusFilter contacts={contacts.data} />}
            empty={
              <EmptyState
                message="No contacts yet. Add the people you sell to and keep track of every conversation."
                action={
                  <Button variant="secondary" icon={Plus} onClick={() => setEditing("new")}>
                    New contact
                  </Button>
                }
              />
            }
          />
        </Panel>
      )}
      <ContactForm
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        contact={editing === "new" ? null : editing}
      />
      <ConfirmDeleteDialog
        target={deleting}
        onClose={() => setDeleting(null)}
        failureMessage="Couldn't delete the contact. Try again."
        onConfirm={async (target) => {
          await remove.mutateAsync(target.id);
          toast.success("Contact deleted");
        }}
      />
    </>
  );
}
