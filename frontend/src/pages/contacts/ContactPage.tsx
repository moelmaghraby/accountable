import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { isNotFound } from "../../api/client";
import { useContact, useContactTimeline, useDelete } from "../../api/queries";
import { StatusBadge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { ConfirmDeleteDialog, type DeleteTarget } from "../../components/ConfirmDeleteDialog";
import { DealList } from "../../components/DealList";
import { EmptyState } from "../../components/EmptyState";
import { LoadState } from "../../components/LoadState";
import { usePageTitle } from "../../components/PageHeader";
import { Panel } from "../../components/Panel";
import {
  DetailList,
  DetailsActions,
  DetailsHeader,
  RecordLayout,
} from "../../components/RecordLayout";
import { TimelinePanel } from "../../components/Timeline";
import { WhoAdded } from "../../components/WhoAdded";
import { DealForm } from "../deals/DealForm";
import { NotFoundPage } from "../NotFoundPage";
import { ContactForm } from "./ContactForm";

/** A contact's details, organization, deals and timeline (CON-3). */
export function ContactPage() {
  const id = Number(useParams().id);
  const contact = useContact(id);
  const timeline = useContactTimeline(id);
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<"edit" | "deal" | null>(null);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);
  const remove = useDelete("contacts");
  usePageTitle(contact.data?.name ?? "Contact");

  if (!Number.isInteger(id) || isNotFound(contact.error)) return <NotFoundPage />;
  if (contact.data === undefined) {
    return (
      <LoadState what="this contact" error={contact.error} onRetry={() => contact.refetch()} />
    );
  }
  const person = contact.data;

  return (
    <RecordLayout
      details={
        <Panel>
          <DetailsHeader
            eyebrow="Contact"
            title={person.name}
            badges={<StatusBadge status={person.status} />}
          />
          <DetailList
            items={[
              { label: "Job title", value: person.job_title },
              {
                label: "Organization",
                value: person.organization && (
                  <Link to={`/organizations/${person.organization.id}`}>
                    {person.organization.name}
                  </Link>
                ),
              },
              {
                label: "Email",
                value: person.email && <a href={`mailto:${person.email}`}>{person.email}</a>,
              },
              { label: "Phone", value: person.phone },
            ]}
          />
          <DetailsActions>
            <Button variant="secondary" icon={Pencil} onClick={() => setDialog("edit")}>
              Edit
            </Button>
            <Button
              variant="secondary"
              icon={Trash2}
              onClick={() => setDeleting({ kind: "contact", id: person.id, name: person.name })}
            >
              Delete
            </Button>
          </DetailsActions>
          <WhoAdded record={person} />
        </Panel>
      }
    >
      <Panel
        title={`Deals (${person.deals.length})`}
        actions={
          <Button variant="secondary" icon={Plus} onClick={() => setDialog("deal")}>
            New deal
          </Button>
        }
      >
        {person.deals.length === 0 ? (
          <EmptyState compact message={`${person.name} isn't the main contact on any deal yet.`} />
        ) : (
          <DealList deals={person.deals} />
        )}
      </Panel>
      <TimelinePanel
        entries={timeline.data}
        error={timeline.error}
        onRetry={() => timeline.refetch()}
        parent={{ contact_id: person.id }}
        showDealLinks
      />

      <ContactForm
        open={dialog === "edit"}
        onOpenChange={(open) => !open && setDialog(null)}
        contact={person}
      />
      <DealForm
        open={dialog === "deal"}
        onOpenChange={(open) => !open && setDialog(null)}
        initial={{ organization_id: person.organization_id, main_contact_id: person.id }}
      />
      <ConfirmDeleteDialog
        target={deleting}
        onClose={() => setDeleting(null)}
        failureMessage="Couldn't delete the contact. Try again."
        onConfirm={async (target) => {
          await remove.mutateAsync(target.id);
          toast.success("Contact deleted");
          navigate("/contacts"); // DEL-2
        }}
      />
    </RecordLayout>
  );
}
