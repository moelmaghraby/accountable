import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useOrganizations, useDelete } from "../../api/queries";
import type { OrganizationListItem } from "../../api/types";
import { Button } from "../../components/Button";
import { ConfirmDeleteDialog, type DeleteTarget } from "../../components/ConfirmDeleteDialog";
import { DataTable, textSort } from "../../components/DataTable";
import { EmptyState } from "../../components/EmptyState";
import { LoadState } from "../../components/LoadState";
import { PageHeader, usePageTitle } from "../../components/PageHeader";
import { Panel } from "../../components/Panel";
import { formatMoney } from "../../lib/money";
import { OrganizationForm } from "./OrganizationForm";

export function websiteHref(website: string): string {
  return /^https?:\/\//i.test(website) ? website : `https://${website}`;
}

const columns: ColumnDef<OrganizationListItem, unknown>[] = [
  {
    id: "name",
    accessorKey: "name",
    header: "Name",
    sortingFn: textSort,
    cell: ({ row }) => <Link to={`/organizations/${row.original.id}`}>{row.original.name}</Link>,
  },
  {
    id: "industry",
    accessorFn: (o) => o.industry ?? undefined,
    header: "Industry",
    sortingFn: textSort,
    cell: ({ row }) => row.original.industry,
  },
  {
    id: "website",
    accessorFn: (o) => o.website ?? undefined,
    header: "Website",
    sortingFn: textSort,
    cell: ({ row }) =>
      row.original.website && (
        <a href={websiteHref(row.original.website)} target="_blank" rel="noreferrer">
          {row.original.website}
        </a>
      ),
  },
  { id: "contacts", accessorKey: "contact_count", header: "Contacts", meta: { numeric: true } },
  {
    id: "open_deals",
    accessorKey: "open_deal_count",
    header: "Open deals",
    meta: { numeric: true },
  },
  {
    id: "open_value",
    accessorKey: "open_value_cents",
    header: "Open value",
    meta: { numeric: true },
    cell: ({ row }) => formatMoney(row.original.open_value_cents),
  },
];

const searchText = (o: OrganizationListItem) => `${o.name} ${o.industry ?? ""} ${o.website ?? ""}`;

export function OrganizationsPage() {
  usePageTitle("Organizations");
  const organizations = useOrganizations();
  const [editing, setEditing] = useState<OrganizationListItem | "new" | null>(null);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);
  const remove = useDelete("organizations");
  const rowName = useCallback((o: OrganizationListItem) => o.name, []);
  const onDelete = useCallback(
    (o: OrganizationListItem) => setDeleting({ kind: "organization", id: o.id, name: o.name }),
    [],
  );

  return (
    <>
      <PageHeader
        title="Organizations"
        description="The companies you sell to."
        action={
          <Button variant="primary" icon={Plus} onClick={() => setEditing("new")}>
            New organization
          </Button>
        }
      />
      {organizations.data === undefined ? (
        <LoadState
          what="organizations"
          error={organizations.error}
          onRetry={() => organizations.refetch()}
        />
      ) : (
        <Panel>
          <DataTable
            label="Organizations"
            rows={organizations.data}
            columns={columns}
            searchText={searchText}
            noun={{ singular: "organization", plural: "organizations" }}
            defaultSort={{ id: "name", desc: false }}
            rowName={rowName}
            onEdit={setEditing}
            onDelete={onDelete}
            empty={
              <EmptyState
                message="No organizations yet. Add your first organization to keep track of who you sell to."
                action={
                  <Button variant="secondary" icon={Plus} onClick={() => setEditing("new")}>
                    New organization
                  </Button>
                }
              />
            }
          />
        </Panel>
      )}
      <OrganizationForm
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        organization={editing === "new" ? null : editing}
      />
      <ConfirmDeleteDialog
        target={deleting}
        onClose={() => setDeleting(null)}
        failureMessage="Couldn't delete the organization. Try again."
        onConfirm={async (target) => {
          await remove.mutateAsync(target.id);
          toast.success("Organization deleted");
        }}
      />
    </>
  );
}
