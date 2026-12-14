import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { App } from "antd";
import { DeleteOutlined } from "@ant-design/icons";
import LeadFiltersBar, { LeadPageActions } from "./LeadFiltersBar";
import PageHeader from "../../../components/ui/PageHeader";
import LeadsTable from "./LeadsTable";
import LeadBoard from "./LeadBoard";
import LeadFormModal from "./LeadFormModal";
import LostReasonModal from "./LostReasonModal";
import ConvertToCustomerModal from "./ConvertToCustomerModal";
import ImportWizardModal from "./ImportWizardModal";
import PriorityLeadsSection from "./PriorityLeadsSection";
import LogCallModal from "./LogCallModal";
import useLeads from "../hooks/useLeads";
import { getPriorityLeads } from "../utils/upcomingFollowUps";
import useLeadStatusChangeFlow from "../hooks/useLeadStatusChangeFlow";
import useUserDirectory from "../../../hooks/useUserDirectory";
import useSessionStore from "../../../store/sessionStore";
import { usePermission } from "../../../hooks/usePermission";
import { createLead, updateLead, bulkDeleteLeads, toggleHotFlag, exportLeads, logLeadCall } from "../api/leadApi";
import { ROUTE_PATHS } from "../../../constants/routePaths.constants";
import LeadMobileList from "./LeadMobileList";
import { useIsPhone } from "../../../hooks/useIsPhone";

// On a phone, "Needs attention" shows this many before "Show all" (2026-10-23).
const PHONE_PRIORITY_LIMIT = 3;

/**
 * Shared shell for `/leads` (Table) and `/leads/board` (Board) — one page
 * component behind both routes, per §8's "toggle between Table/Board from
 * the same page." Filters live in the URL's search params so switching
 * views (which navigates between the two routes) never loses the current
 * search/owner/follow-up selection.
 */
function LeadsListPage({ view }) {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const isPhone = useIsPhone();
  const [searchParams, setSearchParams] = useSearchParams();
  const { users } = useUserDirectory();
  const currentUser = useSessionStore((state) => state.user);
  const canEdit = usePermission("leads", "edit");
  // Bulk delete and the Deleted leads view are the admin ROLE's alone (14
  // Dec 2026) — not the leads.delete permission, which any template can grant.
  const isAdmin = currentUser?.role === "admin";
  const canReassignOwner = canEdit && currentUser?.role !== "sales_associate";

  const filters = {
    search: searchParams.get("search") || "",
    owner: searchParams.get("owner") || "",
    followUp: searchParams.get("followUp") || "",
    clientType: searchParams.get("clientType") || "",
  };

  const { leads, isLoading, refetch } = useLeads(filters);
  // Pure frontend derivation from the already-fetched `leads` list — no new
  // backend endpoint, per this task's own scope. Computed from whatever the
  // current filters loaded rather than a separate always-unfiltered fetch
  // (which would need its own API call): with the default (empty) filters
  // this is the full leads list, matching "pinned, always visible" in
  // practice without adding a second network round-trip.
  const priorityLeads = getPriorityLeads(leads);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isSubmittingForm, setIsSubmittingForm] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [logCallTarget, setLogCallTarget] = useState(null);
  const [isLoggingCall, setIsLoggingCall] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [isBulkActing, setIsBulkActing] = useState(false);

  const statusFlow = useLeadStatusChangeFlow({ onChanged: refetch });

  function handleFilterChange(patch) {
    const next = { ...filters, ...patch };
    const nextParams = new URLSearchParams();
    Object.entries(next).forEach(([key, value]) => {
      if (value) {
        nextParams.set(key, value);
      }
    });
    setSearchParams(nextParams);
  }

  function handleViewChange(nextView) {
    const path = nextView === "board" ? ROUTE_PATHS.LEADS_BOARD : ROUTE_PATHS.LEADS;
    navigate({ pathname: path, search: searchParams.toString() });
  }

  // Same unguarded-promise gap found and fixed on Customer creation
  // (CustomersListPage.jsx#handleCreateCustomer) — a failed createLead call
  // previously rejected with no catch at all, an unhandled rejection visible
  // only in the console. Caught here and surfaced via the backend's own
  // validation message; the form stays open on failure so the user doesn't
  // lose what they'd entered.
  async function handleCreateLead(values) {
    setIsSubmittingForm(true);

    try {
      await createLead(values);
      message.success("Lead created");
      setIsFormOpen(false);
      refetch();
    } catch (error) {
      message.error(error.response?.data?.message || "Failed to create lead");
    } finally {
      setIsSubmittingForm(false);
    }
  }

  async function handleToggleHot(lead) {
    await toggleHotFlag(lead._id);
    refetch();
  }

  async function handleAssignOwner(lead, ownerId) {
    await updateLead(lead._id, { ownerId });
    refetch();
  }

  async function handleRescheduleFollowUp(lead, followUpDate) {
    await updateLead(lead._id, { followUpDate });
    refetch();
  }

  async function handleLogCall(values) {
    setIsLoggingCall(true);

    try {
      await logLeadCall(logCallTarget._id, values);
      message.success("Call logged");
      setLogCallTarget(null);
      refetch();
    } finally {
      setIsLoggingCall(false);
    }
  }

  // Bulk owner assignment runs the single-lead endpoint per row from the
  // client. Bulk DELETE does not (14 Dec 2026): it is one request to the
  // admin-only `POST /leads/bulk-delete`, below.
  async function handleBulkAssignOwner(ownerId) {
    setIsBulkActing(true);

    try {
      await Promise.all(selectedRowKeys.map((id) => updateLead(id, { ownerId })));
      message.success(`Owner assigned to ${selectedRowKeys.length} lead(s)`);
      setSelectedRowKeys([]);
      refetch();
    } finally {
      setIsBulkActing(false);
    }
  }

  // One request for the whole selection; the server re-checks the admin
  // role, the 20 limit and that the typed count equals the number of ids.
  async function handleBulkDelete() {
    setIsBulkActing(true);

    try {
      const response = await bulkDeleteLeads(selectedRowKeys, selectedRowKeys.length);
      const deletedCount = response?.data?.data?.deletedCount ?? selectedRowKeys.length;
      message.success(`${deletedCount} lead(s) deleted`);
      setSelectedRowKeys([]);
      refetch();
    } catch (error) {
      message.error(error.response?.data?.message || "Failed to delete leads");
    } finally {
      setIsBulkActing(false);
    }
  }

  async function handleExport() {
    setIsExporting(true);

    try {
      const response = await exportLeads(filters);
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.download = "leads-export.xlsx";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } finally {
      setIsExporting(false);
    }
  }

  async function handleConfirmWon(convertPayload) {
    const customer = await statusFlow.confirmWon(convertPayload);
    message.success("Lead converted to customer");
    navigate(`/customers/${customer._id}`);
  }

  return (
    <div>
      <PageHeader
        title="Leads"
        description="Every enquiry, from first call to won or not eligible."
        extra={
          <>
            {isAdmin && (
              <Link
                to={ROUTE_PATHS.LEADS_DELETED}
                className="inline-flex items-center gap-1 px-2 text-sm font-medium text-ink-700 hover:text-ink-900"
              >
                <DeleteOutlined /> Deleted leads
              </Link>
            )}
            <LeadPageActions
              onNewLead={() => setIsFormOpen(true)}
              onImport={() => setIsImportOpen(true)}
              onExport={handleExport}
              isExporting={isExporting}
            />
          </>
        }
      />

      <PriorityLeadsSection
        priorityLeads={priorityLeads}
        maxVisible={isPhone ? PHONE_PRIORITY_LIMIT : undefined}
        onLogCall={setLogCallTarget}
        onRescheduleFollowUp={handleRescheduleFollowUp}
        onRequestStatusChange={statusFlow.requestStatusChange}
        onToggleHot={handleToggleHot}
      />

      <LeadFiltersBar
        filters={filters}
        onFilterChange={handleFilterChange}
        view={view}
        onViewChange={handleViewChange}
      />

      {view === "table" && isPhone ? (
        <LeadMobileList leads={leads} isLoading={isLoading} users={users} onLogCall={setLogCallTarget} />
      ) : view === "table" ? (
        <LeadsTable
          leads={leads}
          isLoading={isLoading}
          users={users}
          canEdit={canEdit}
          canReassignOwner={canReassignOwner}
          canBulkDelete={isAdmin}
          onRequestStatusChange={statusFlow.requestStatusChange}
          onToggleHot={handleToggleHot}
          onAssignOwner={handleAssignOwner}
          onRescheduleFollowUp={handleRescheduleFollowUp}
          onLogCall={setLogCallTarget}
          selectedRowKeys={selectedRowKeys}
          onSelectionChange={setSelectedRowKeys}
          onBulkAssignOwner={handleBulkAssignOwner}
          onBulkDelete={handleBulkDelete}
          isBulkActing={isBulkActing}
        />
      ) : (
        <LeadBoard leads={leads} canEdit={canEdit} onRequestStatusChange={statusFlow.requestStatusChange} />
      )}

      <LeadFormModal
        open={isFormOpen}
        mode="create"
        onCancel={() => setIsFormOpen(false)}
        onSubmit={handleCreateLead}
        isSubmitting={isSubmittingForm}
      />

      <ImportWizardModal
        open={isImportOpen}
        onCancel={() => setIsImportOpen(false)}
        onImported={refetch}
      />

      <LogCallModal
        open={Boolean(logCallTarget)}
        onCancel={() => setLogCallTarget(null)}
        onSubmit={handleLogCall}
        isSubmitting={isLoggingCall}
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
    </div>
  );
}

export default LeadsListPage;
