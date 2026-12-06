import type { ColumnDef } from "@tanstack/react-table";
import { Plus, X } from "lucide-react";
import { useCallback, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { useDeals, useDelete } from "../../api/queries";
import type { Deal } from "../../api/types";
import { LateBadge, StageBadge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { ConfirmDeleteDialog, type DeleteTarget } from "../../components/ConfirmDeleteDialog";
import { DataTable, orderSort, textSort } from "../../components/DataTable";
import { EmptyState } from "../../components/EmptyState";
import { LoadState } from "../../components/LoadState";
import { PageHeader, usePageTitle } from "../../components/PageHeader";
import { Panel } from "../../components/Panel";
import { formatShortDate } from "../../lib/dates";
import { useUpdateSearchParams } from "../../lib/searchParams";
import { formatMoney } from "../../lib/money";
import { STAGE_INFO, STAGES, type Stage } from "../../lib/stages";
import { DealForm } from "./DealForm";
import styles from "./DealsPage.module.css";

const columns: ColumnDef<Deal, unknown>[] = [
  {
    id: "name",
    accessorKey: "name",
    header: "Name",
    sortingFn: textSort,
    cell: ({ row }) => <Link to={`/deals/${row.original.id}`}>{row.original.name}</Link>,
  },
  {
    id: "organization",
    accessorFn: (d) => d.organization_name ?? undefined,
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
    id: "main_contact",
    accessorFn: (d) => d.main_contact_name ?? undefined,
    header: "Main contact",
    sortingFn: textSort,
    cell: ({ row }) =>
      row.original.main_contact_id && (
        <Link to={`/contacts/${row.original.main_contact_id}`}>
          {row.original.main_contact_name}
        </Link>
      ),
  },
  {
    id: "stage",
    accessorKey: "stage",
    header: "Stage",
    sortingFn: orderSort(STAGES),
    cell: ({ row }) => <StageBadge stage={row.original.stage} />,
  },
  {
    id: "value",
    accessorKey: "value_cents",
    header: "Value",
    meta: { numeric: true },
    cell: ({ row }) => formatMoney(row.original.value_cents),
  },
  {
    id: "probability",
    accessorKey: "probability",
    header: "Probability",
    meta: { numeric: true },
    cell: ({ row }) => `${row.original.probability}%`,
  },
  {
    id: "close_date",
    accessorFn: (d) => d.close_date ?? undefined,
    header: "Close date",
    meta: { numeric: true },
    cell: ({ row }) =>
      row.original.close_date && (
        <span className={styles.closeDate}>
          {row.original.is_late && <LateBadge />}
          {formatShortDate(row.original.close_date)}
        </span>
      ),
  },
];

const searchText = (d: Deal) =>
  `${d.name} ${d.organization_name ?? ""} ${d.main_contact_name ?? ""}`;

export function DealsPage() {
  usePageTitle("Deals");
  const deals = useDeals();
  const [params] = useSearchParams();
  const updateParams = useUpdateSearchParams();
  const stageParam = params.get("stage");
  const stage = STAGES.includes(stageParam as Stage) ? (stageParam as Stage) : null;
  const [editing, setEditing] = useState<Deal | "new" | null>(null);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);
  const remove = useDelete("deals");
  const filter = useCallback((d: Deal) => !stage || d.stage === stage, [stage]);
  const rowName = useCallback((d: Deal) => d.name, []);
  const onDelete = useCallback(
    (d: Deal) => setDeleting({ kind: "deal", id: d.id, name: d.name }),
    [],
  );

  function clearStage() {
    updateParams({ stage: null }, { resetPage: true });
  }

  return (
    <>
      <PageHeader
        title="Deals"
        description="Every deal, open and closed."
        action={
          <Button variant="primary" icon={Plus} onClick={() => setEditing("new")}>
            New deal
          </Button>
        }
      />
      {deals.data === undefined ? (
        <LoadState what="deals" error={deals.error} onRetry={() => deals.refetch()} />
      ) : (
        <Panel>
          <DataTable
            label="Deals"
            rows={deals.data}
            columns={columns}
            searchText={searchText}
            noun={{ singular: "deal", plural: "deals" }}
            defaultSort={{ id: "close_date", desc: false }}
            filter={filter}
            rowName={rowName}
            onEdit={setEditing}
            onDelete={onDelete}
            toolbar={
              stage && (
                <span className={`${styles.chip} strong-fill`}>
                  Stage: {STAGE_INFO[stage].label}
                  <button type="button" aria-label="Clear the stage filter" onClick={clearStage}>
                    <X size={14} aria-hidden />
                  </button>
                </span>
              )
            }
            empty={
              <EmptyState
                message="No deals yet. Add your first deal to start your pipeline."
                action={
                  <Button variant="secondary" icon={Plus} onClick={() => setEditing("new")}>
                    New deal
                  </Button>
                }
              />
            }
          />
        </Panel>
      )}
      <DealForm
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        deal={editing === "new" ? null : editing}
      />
      <ConfirmDeleteDialog
        target={deleting}
        onClose={() => setDeleting(null)}
        failureMessage="Couldn't delete the deal. Try again."
        onConfirm={async (target) => {
          await remove.mutateAsync(target.id);
          toast.success("Deal deleted");
        }}
      />
    </>
  );
}
