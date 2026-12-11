import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Drawer, Skeleton, App } from "antd";
import { FireFilled } from "@ant-design/icons";
import useLeadDetail from "../modules/lead/hooks/useLeadDetail";
import useLeadStatusChangeFlow from "../modules/lead/hooks/useLeadStatusChangeFlow";
import useUserDirectory from "../hooks/useUserDirectory";
import LeadDetailContent from "../modules/lead/components/LeadDetailContent";
import LogCallModal from "../modules/lead/components/LogCallModal";
import LeadFormModal from "../modules/lead/components/LeadFormModal";
import LostReasonModal from "../modules/lead/components/LostReasonModal";
import ConvertToCustomerModal from "../modules/lead/components/ConvertToCustomerModal";
import SiteSurveysSection from "../modules/siteSurvey/components/SiteSurveysSection";
import { logLeadCall, updateLead, deleteLead, convertLeadToCustomer, toggleHotFlag } from "../modules/lead/api/leadApi";
import { createContract } from "../modules/customer/api/customerApi";
import { ROUTE_PATHS } from "../constants/routePaths.constants";
import { LEAD_STATUS_LABELS } from "../modules/lead/constants/lead.constants";
import { StatusTag } from "../components/ui/StatusTag";
import { tones } from "../theme/tokens";

/**
 * A real route (`/leads/:id`, linkable/refreshable) that renders as a
 * slide-over per leads-customer-functional-spec.md, not a full page
 * navigation — closing it (or the drawer's own close button) goes back to
 * `/leads`.
 */
function LeadDetailPage() {
  const { message } = App.useApp();
  const { id } = useParams();
  const navigate = useNavigate();
  const { lead, callHistory, isLoading, refetch } = useLeadDetail(id);
  const { users } = useUserDirectory();

  const [isLogCallOpen, setIsLogCallOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // "Won" goes through the shared won/lost flow (Convert-to-Customer modal
  // + forced status change to won, per the functional spec's "Won ...
  // triggers Convert to Customer flow"). "Lost" uses the same flow's lost
  // half. The standalone "Convert to Customer" button below is intentionally
  // separate — it converts without forcing status to won, for converting a
  // lead that hasn't been marked won yet.
  const statusFlow = useLeadStatusChangeFlow({ onChanged: refetch });
  const [isConvertOnlyOpen, setIsConvertOnlyOpen] = useState(false);

  function handleClose() {
    navigate(ROUTE_PATHS.LEADS);
  }

  if (isLoading || !lead) {
    return (
      <Drawer open width={640} onClose={handleClose} title="Loading...">
        <div className="space-y-6" aria-busy="true">
          <Skeleton active title={{ width: "40%" }} paragraph={{ rows: 2 }} />
          <Skeleton active title={false} paragraph={{ rows: 6 }} />
        </div>
      </Drawer>
    );
  }

  // `useUserDirectory()` only returns active users (`GET /users/dropdown`,
  // `isActive: true`) — a lead owned by a since-deactivated user won't be
  // found here. Falling through to `undefined` would render as "—" via
  // `LeadDetailContent`'s own `ownerName || "—"`, indistinguishable from
  // "no owner set at all" — "Unknown user" is more honest when an owner
  // genuinely exists but can't be resolved to a name right now.
  const ownerName = users.find((user) => user._id === lead.ownerId)?.name || (lead.ownerId ? "Unknown user" : null);

  async function handleLogCall(values) {
    setIsSubmitting(true);
    try {
      await logLeadCall(id, values);
      message.success("Call logged");
      setIsLogCallOpen(false);
      refetch();
    } finally {
      setIsSubmitting(false);
    }
  }

  // Was calling the generic `updateLead` — its `updatableFields` allow-list
  // (lead.service.js) deliberately excludes `isHot`, so that call silently
  // no-opped (200 OK, but the field never actually changed server-side).
  // `toggleHotFlag` hits the dedicated `PATCH /leads/:id/hot` endpoint,
  // the same one LeadsListPage.jsx's (working) table toggle already uses.
  async function handleToggleHot() {
    await toggleHotFlag(id);
    refetch();
  }

  async function handleEditSubmit(values) {
    setIsSubmitting(true);
    try {
      await updateLead(id, values);
      message.success("Lead updated");
      setIsEditOpen(false);
      refetch();
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDelete() {
    await deleteLead(id);
    message.success("Lead deleted");
    navigate(ROUTE_PATHS.LEADS);
  }

  async function handleConfirmWon(convertPayload) {
    const customer = await statusFlow.confirmWon(convertPayload);
    message.success("Lead converted to customer");
    navigate(`/customers/${customer._id}`);
  }

  async function handleConfirmConvertOnly({ contractAmount, ...customerPayload }) {
    setIsSubmitting(true);
    try {
      const response = await convertLeadToCustomer(id, customerPayload);
      const customer = response.data.data;
      await createContract(customer._id, { type: "onetime", amount: contractAmount });
      message.success("Lead converted to customer");
      setIsConvertOnlyOpen(false);
      navigate(`/customers/${customer._id}`);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <Drawer
        open
        // Widened 640 -> 920 (2026-08-05). Site Details' two-column
        // `Descriptions` was cramped at 640 — long values (site address,
        // "Estimated Units Consumed") wrapped over several lines against
        // their labels. Widening the PANEL rather than that one section's
        // columns keeps every section in step with each other: Contact
        // Info, Site Details and Call History all gain the same room, and
        // none ends up visually out of step with the others.
        //
        // `min(920px, 100vw)` not a bare number, so the panel stays exactly
        // as wide as the viewport on mobile — a fixed 920 would otherwise
        // exceed a phone's width. Unchanged behavior there: still
        // effectively full-width, as before.
        width="min(920px, 100vw)"
        onClose={handleClose}
        title={
          <span className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="truncate font-semibold text-ink-900">{lead.name}</span>
            {/* Inline `style`, not a Tailwind className — the Drawer's own
                title styling sets a color on its children that a plain
                utility class loses to (verified: stayed near-black even for
                a genuinely hot lead until switched to inline style). */}
            {lead.isHot && <FireFilled style={{ color: tones.orange.solid }} title="Hot lead" />}
            <StatusTag domain="lead" status={lead.status} className="!mr-0">
              {LEAD_STATUS_LABELS[lead.status]}
            </StatusTag>
          </span>
        }
      >
        <LeadDetailContent
          lead={lead}
          callHistory={callHistory}
          ownerName={ownerName}
          onLogCall={() => setIsLogCallOpen(true)}
          onToggleHot={handleToggleHot}
          onWon={() => statusFlow.requestStatusChange(lead, "won")}
          onLost={() => statusFlow.requestStatusChange(lead, "lost")}
          onConvert={() => setIsConvertOnlyOpen(true)}
          onEdit={() => setIsEditOpen(true)}
          onDelete={handleDelete}
        />
        {/* Site surveys (11 Dec 2026) — their own collection, fetched here. */}
        <div className="mt-6">
          <SiteSurveysSection
            target={{ kind: "lead", id: lead._id }}
            defaults={{ customerName: lead.name, mobile: lead.phone, email: lead.email, billingAddress: lead.siteAddress }}
          />
        </div>
      </Drawer>

      <LogCallModal
        open={isLogCallOpen}
        onCancel={() => setIsLogCallOpen(false)}
        onSubmit={handleLogCall}
        isSubmitting={isSubmitting}
      />

      <LeadFormModal
        open={isEditOpen}
        mode="edit"
        initialLead={lead}
        onCancel={() => setIsEditOpen(false)}
        onSubmit={handleEditSubmit}
        isSubmitting={isSubmitting}
      />

      <LostReasonModal
        open={Boolean(statusFlow.lostTarget)}
        leadName={statusFlow.lostTarget?.name}
        onCancel={statusFlow.cancelLost}
        onConfirm={statusFlow.confirmLost}
        isSubmitting={statusFlow.isSubmitting}
      />

      <ConvertToCustomerModal
        open={Boolean(statusFlow.wonTarget)}
        lead={statusFlow.wonTarget}
        onCancel={statusFlow.cancelWon}
        onConfirm={handleConfirmWon}
        isSubmitting={statusFlow.isSubmitting}
      />

      <ConvertToCustomerModal
        open={isConvertOnlyOpen}
        lead={lead}
        onCancel={() => setIsConvertOnlyOpen(false)}
        onConfirm={handleConfirmConvertOnly}
        isSubmitting={isSubmitting}
      />
    </>
  );
}

export default LeadDetailPage;
