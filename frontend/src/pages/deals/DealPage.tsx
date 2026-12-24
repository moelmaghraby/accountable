import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { isNotFound } from "../../api/client";
import { useDeal, useDealTimeline, useDelete } from "../../api/queries";
import { LateBadge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { ConfirmDeleteDialog, type DeleteTarget } from "../../components/ConfirmDeleteDialog";
import { LoadState } from "../../components/LoadState";
import { usePageTitle } from "../../components/PageHeader";
import { Panel } from "../../components/Panel";
import {
  DetailList,
  DetailsActions,
  DetailsHeader,
  Figures,
  RecordLayout,
} from "../../components/RecordLayout";
import { TimelinePanel } from "../../components/Timeline";
import { WhoAdded } from "../../components/WhoAdded";
import { formatShortDate } from "../../lib/dates";
import { formatMoney } from "../../lib/money";
import { NotFoundPage } from "../NotFoundPage";
import { DealForm } from "./DealForm";
import styles from "./DealsPage.module.css";
import { StageControl } from "./StageControl";

/** A deal's details, stage control and timeline (DEAL-2, DEAL-3). */
export function DealPage() {
  const id = Number(useParams().id);
  const deal = useDeal(id);
  const timeline = useDealTimeline(id);
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);
  const remove = useDelete("deals");
  usePageTitle(deal.data?.name ?? "Deal");

  if (!Number.isInteger(id) || isNotFound(deal.error)) return <NotFoundPage />;
  if (deal.data === undefined) {
    return <LoadState what="this deal" error={deal.error} onRetry={() => deal.refetch()} />;
  }
  const d = deal.data;

  return (
    <RecordLayout
      details={
        <Panel>
          <DetailsHeader eyebrow="Deal" title={d.name} badges={<StageControl deal={d} />} />
          <Figures
            items={[
              { label: "Value", value: formatMoney(d.value_cents) },
              { label: "Expected revenue", value: formatMoney(d.expected_cents) },
            ]}
          />
          <DetailList
            items={[
              { label: "Probability", value: `${d.probability}%`, mono: true },
              {
                label: "Close date",
                value: d.close_date && (
                  <span className={styles.closeDate}>
                    <span className="mono">{formatShortDate(d.close_date)}</span>
                    {d.is_late && <LateBadge />}
                  </span>
                ),
              },
              {
                label: "Organization",
                value: d.organization_id && (
                  <Link to={`/organizations/${d.organization_id}`}>{d.organization_name}</Link>
                ),
              },
              {
                label: "Main contact",
                value: d.main_contact_id && (
                  <Link to={`/contacts/${d.main_contact_id}`}>{d.main_contact_name}</Link>
                ),
              },
            ]}
          />
          <DetailsActions>
            <Button variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>
              Edit
            </Button>
            <Button
              variant="secondary"
              icon={Trash2}
              onClick={() => setDeleting({ kind: "deal", id: d.id, name: d.name })}
            >
              Delete
            </Button>
          </DetailsActions>
          <WhoAdded record={d} />
        </Panel>
      }
    >
      <TimelinePanel
        entries={timeline.data}
        error={timeline.error}
        onRetry={() => timeline.refetch()}
        parent={{ deal_id: d.id }}
      />
      <DealForm open={editing} onOpenChange={setEditing} deal={d} />
      <ConfirmDeleteDialog
        target={deleting}
        onClose={() => setDeleting(null)}
        failureMessage="Couldn't delete the deal. Try again."
        onConfirm={async (target) => {
          await remove.mutateAsync(target.id);
          toast.success("Deal deleted");
          navigate("/deals"); // DEL-2
        }}
      />
    </RecordLayout>
  );
}
