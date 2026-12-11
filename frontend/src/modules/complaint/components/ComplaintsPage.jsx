import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { App, Button, Segmented, Select, Tag } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import PageHeader from "../../../components/ui/PageHeader";
import { EmptyState, ErrorState } from "../../../components/ui/SectionCard";
import { usePermission } from "../../../hooks/usePermission";
import { useIsPhone } from "../../../hooks/useIsPhone";
import useSessionStore from "../../../store/sessionStore";
import { listComplaints, createComplaint } from "../api/complaintApi";
import {
  PRIORITY,
  STAFF_STATUS,
  COMPLAINT_SOURCES,
  complaintSourceLabel,
  canCreateComplaint,
} from "../constants/complaint.constants";
import NewComplaintModal from "./NewComplaintModal";
import { isVisitOverdue, timeAgo } from "../utils/complaintTime";
import { formatDate } from "../../../utils/date.utils";
import ShareComplaintLinkButton from "./ShareComplaintLinkButton";

/**
 * `/complaints` (2026-10-23) — customer complaints from the public form.
 *
 * - Assigners (admin, or `complaints.assign` / `complaints.view_all`): every
 *   complaint, unassigned ones highlighted on top, filters All / Unassigned /
 *   Assigned / Resolved, and the "Share complaint link" button.
 * - Everyone else: "My complaints" — what is assigned to them (the server
 *   decides), Active / Resolved.
 *
 * Cards, not a table, so it reads on a phone; a tap opens `/complaints/:id`.
 */
const ASSIGNER_FILTERS = [
  { value: "all", label: "All", match: () => true },
  { value: "unassigned", label: "Unassigned", match: (row) => row.status === "open" },
  { value: "assigned", label: "Assigned", match: (row) => ["assigned", "on_the_way", "working"].includes(row.status) },
  { value: "resolved", label: "Resolved", match: (row) => ["resolved", "closed"].includes(row.status) },
];
const TECHNICIAN_FILTERS = [
  { value: "active", label: "Active", match: (row) => !["resolved", "closed"].includes(row.status) },
  { value: "resolved", label: "Resolved", match: (row) => ["resolved", "closed"].includes(row.status) },
];

function ComplaintRow({ row, onOpen }) {
  const unassigned = row.status === "open";
  const priority = PRIORITY[row.priority];
  const overdue = isVisitOverdue(row);
  return (
    <li>
      <button
        type="button"
        data-testid="complaint-row"
        data-number={row.number}
        data-unassigned={unassigned ? "true" : "false"}
        onClick={() => onOpen(row._id)}
        className={`flex w-full items-start justify-between gap-3 rounded-xl border p-4 text-left shadow-card transition-shadow hover:border-navy-300 hover:shadow-raised ${
          unassigned ? "border-l-4 border-danger-border border-l-danger-solid bg-danger-bg" : "border-ink-200 bg-white"
        }`}
      >
        <div className="min-w-0">
          <p className="mb-0.5 flex flex-wrap items-center gap-x-2 font-semibold text-ink-900">
            <span className="text-ink-500 tabular-nums">{row.number}</span>
            <span>{row.customerName || row.companyName || row.contactName || "Customer"}</span>
          </p>
          <p className="mb-1 text-sm text-ink-600 tabular-nums">{row.contactPhone}</p>
          <p className="mb-1 truncate text-ink-700">{row.description}</p>
          <p className="mb-0 text-xs text-ink-500">
            <span data-testid="complaint-source">Source: {complaintSourceLabel(row.complaintSource)}</span>
            {" · "}
            {timeAgo(row.createdAt)}
            {row.assigneeName && ` · ${row.assigneeName}`}
            {row.visitDate && ` · visit ${formatDate(row.visitDate)}`}
          </p>
          {overdue && <p className="mb-0 mt-1 text-sm font-semibold text-danger-fg">Visit date has passed</p>}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <Tag color={STAFF_STATUS[row.status]?.color} className="!mr-0">
            {STAFF_STATUS[row.status]?.label}
          </Tag>
          {priority && (
            <Tag color={priority.color} className="!mr-0">
              {priority.label}
            </Tag>
          )}
        </div>
      </button>
    </li>
  );
}

function ComplaintsPage() {
  const canAssign = usePermission("complaints", "assign");
  const canSeeAll = usePermission("complaints", "view_all") || canAssign;
  const navigate = useNavigate();
  const isPhone = useIsPhone();
  const filters = canSeeAll ? ASSIGNER_FILTERS : TECHNICIAN_FILTERS;
  const [rows, setRows] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState(filters[0].value);
  // Source filter (2026-12-11): "all", one source, or "none" (older complaints).
  const [sourceFilter, setSourceFilter] = useState("all");
  const [isNewOpen, setIsNewOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const { message } = App.useApp();
  const currentUser = useSessionStore((state) => state.user);
  const canCreate = canCreateComplaint(currentUser);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await listComplaints();
      setRows(response.data.data);
    } catch (loadError) {
      setError(loadError);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const sourceRows = useMemo(() => {
    if (sourceFilter === "all") return rows;
    if (sourceFilter === "none") return rows.filter((row) => !row.complaintSource);
    return rows.filter((row) => row.complaintSource === sourceFilter);
  }, [rows, sourceFilter]);
  const counts = useMemo(() => Object.fromEntries(filters.map((f) => [f.value, sourceRows.filter(f.match).length])), [sourceRows, filters]);
  const shown = useMemo(() => sourceRows.filter(filters.find((f) => f.value === filter)?.match || (() => true)), [sourceRows, filter, filters]);

  async function handleCreate(payload) {
    setIsCreating(true);
    try {
      const response = await createComplaint(payload);
      message.success(`Complaint ${response.data.data.number} added`);
      setIsNewOpen(false);
      load();
    } catch (createError) {
      message.error(createError.response?.data?.message || "Could not add the complaint. Please try again.");
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <div>
      <PageHeader
        title={canSeeAll ? "Complaints" : "My complaints"}
        description={
          canSeeAll
            ? "From the public complaint form. Assign each one to a technician."
            : "Complaints assigned to you. Tap one to call the customer and update it."
        }
        extra={
          canAssign || canCreate ? (
            <>
              {canCreate && (
                <Button type="primary" icon={<PlusOutlined />} onClick={() => setIsNewOpen(true)}>
                  New complaint
                </Button>
              )}
              {canAssign && <ShareComplaintLinkButton />}
            </>
          ) : null
        }
      />
      <NewComplaintModal open={isNewOpen} onCancel={() => setIsNewOpen(false)} onSubmit={handleCreate} isSubmitting={isCreating} />
      <div className="space-y-4">
      {/* Four full labels do not fit across a phone: there they scroll sideways
          instead of being cut to "Unass…". */}
      <div className={isPhone ? "-mx-1 overflow-x-auto px-1 pb-1" : ""}>
        <Segmented
          block={!isPhone}
          size="large"
          value={filter}
          onChange={setFilter}
          options={filters.map((f) => ({ value: f.value, label: `${f.label} (${counts[f.value] ?? 0})` }))}
        />
      </div>

      <div className="flex items-center gap-2">
        <span className="text-sm text-ink-600">Source</span>
        <Select
          aria-label="Filter by source"
          className="min-w-[180px]"
          value={sourceFilter}
          onChange={setSourceFilter}
          options={[
            { value: "all", label: "All sources" },
            ...COMPLAINT_SOURCES,
            { value: "none", label: "No source (older)" },
          ]}
        />
      </div>

      {error && <ErrorState message="Could not load complaints" onRetry={load} />}

      {isLoading ? (
        <div className="space-y-2" aria-busy="true">
          {[0, 1, 2].map((i) => (
            // Plain blocks, not Ant Skeleton: its paragraph is a <ul>/<li>.
            <div key={i} className="space-y-2 rounded-xl border border-ink-200 p-4">
              <div className="h-4 w-2/5 animate-pulse rounded bg-ink-100" />
              <div className="h-3 w-3/4 animate-pulse rounded bg-ink-100" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-ink-100" />
            </div>
          ))}
        </div>
      ) : error ? null : shown.length === 0 ? (
        <EmptyState title={filter === "unassigned" ? "Nothing waiting — everything is assigned." : "Nothing here."} />
      ) : (
        <ul className="m-0 list-none space-y-2 p-0">
          {shown.map((row) => (
            <ComplaintRow key={row._id} row={row} onOpen={(id) => navigate(`/complaints/${id}`)} />
          ))}
        </ul>
      )}
      </div>
    </div>
  );
}

export default ComplaintsPage;
