import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { isNotFound } from "../../api/client";
import { useOrganization, useDelete } from "../../api/queries";
import { StatusBadge } from "../../components/Badge";
import { DealList } from "../../components/DealList";
import { Button } from "../../components/Button";
import { ConfirmDeleteDialog, type DeleteTarget } from "../../components/ConfirmDeleteDialog";
import { EmptyState } from "../../components/EmptyState";
import { LoadState } from "../../components/LoadState";
import { usePageTitle } from "../../components/PageHeader";
import { Panel } from "../../components/Panel";
import {
  DetailList,
  DetailsActions,
  DetailsHeader,
  Figures,
  LinkedList,
  RecordLayout,
} from "../../components/RecordLayout";
import { WhoAdded } from "../../components/WhoAdded";
import { formatMoney } from "../../lib/money";
import { ContactForm } from "../contacts/ContactForm";
import { DealForm } from "../deals/DealForm";
import { NotFoundPage } from "../NotFoundPage";
import listStyles from "../RecordLists.module.css";
import { OrganizationForm } from "./OrganizationForm";
import { websiteHref } from "./OrganizationsPage";

/** An organization's details, contacts, deals and figures (ORG-2). */
export function OrganizationPage() {
  const id = Number(useParams().id);
  const organization = useOrganization(id);
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<"edit" | "contact" | "deal" | null>(null);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);
  const remove = useDelete("organizations");
  usePageTitle(organization.data?.name ?? "Organization");

  if (!Number.isInteger(id) || isNotFound(organization.error)) return <NotFoundPage />;
  if (organization.data === undefined) {
    return (
      <LoadState
        what="this organization"
        error={organization.error}
        onRetry={() => organization.refetch()}
      />
    );
  }
  const org = organization.data;

  return (
    <RecordLayout
      details={
        <Panel>
          <DetailsHeader eyebrow="Organization" title={org.name} />
          <Figures
            items={[
              { label: "Open pipeline", value: formatMoney(org.open_value_cents) },
              { label: "Won", value: formatMoney(org.won_value_cents) },
            ]}
          />
          <DetailList
            items={[
              { label: "Industry", value: org.industry },
              {
                label: "Website",
                value: org.website && (
                  <a href={websiteHref(org.website)} target="_blank" rel="noreferrer">
                    {org.website}
                  </a>
                ),
              },
              { label: "Notes", value: org.notes },
            ]}
          />
          <DetailsActions>
            <Button variant="secondary" icon={Pencil} onClick={() => setDialog("edit")}>
              Edit
            </Button>
            <Button
              variant="secondary"
              icon={Trash2}
              onClick={() => setDeleting({ kind: "organization", id: org.id, name: org.name })}
            >
              Delete
            </Button>
          </DetailsActions>
          <WhoAdded record={org} />
        </Panel>
      }
    >
      <Panel
        title={`Contacts (${org.contacts.length})`}
        actions={
          <Button variant="secondary" icon={Plus} onClick={() => setDialog("contact")}>
            New contact
          </Button>
        }
      >
        {org.contacts.length === 0 ? (
          <EmptyState
            compact
            message={`No contacts at ${org.name} yet. Add the people you talk to there.`}
          />
        ) : (
          <LinkedList>
            {org.contacts.map((contact) => (
              <li key={contact.id}>
                <div className={listStyles.main}>
                  <Link to={`/contacts/${contact.id}`}>{contact.name}</Link>
                  {contact.job_title && <span className={listStyles.sub}>{contact.job_title}</span>}
                </div>
                <StatusBadge status={contact.status} />
              </li>
            ))}
          </LinkedList>
        )}
      </Panel>
      <Panel
        title={`Deals (${org.deals.length})`}
        actions={
          <Button variant="secondary" icon={Plus} onClick={() => setDialog("deal")}>
            New deal
          </Button>
        }
      >
        {org.deals.length === 0 ? (
          <EmptyState
            compact
            message={`No deals with ${org.name} yet. Add a deal to start tracking it.`}
          />
        ) : (
          <DealList deals={org.deals} />
        )}
      </Panel>

      <OrganizationForm
        open={dialog === "edit"}
        onOpenChange={(open) => !open && setDialog(null)}
        organization={org}
      />
      <ContactForm
        open={dialog === "contact"}
        onOpenChange={(open) => !open && setDialog(null)}
        initial={{ organization_id: org.id }}
      />
      <DealForm
        open={dialog === "deal"}
        onOpenChange={(open) => !open && setDialog(null)}
        initial={{ organization_id: org.id }}
      />
      <ConfirmDeleteDialog
        target={deleting}
        onClose={() => setDeleting(null)}
        failureMessage="Couldn't delete the organization. Try again."
        onConfirm={async (target) => {
          await remove.mutateAsync(target.id);
          toast.success("Organization deleted");
          navigate("/organizations"); // DEL-2
        }}
      />
    </RecordLayout>
  );
}
