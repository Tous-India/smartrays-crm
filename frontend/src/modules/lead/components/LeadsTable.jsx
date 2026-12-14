import { useState } from "react";
import { Table, Select, Button, Tooltip, Space, Skeleton } from "antd";
import { FireOutlined, FireFilled, PhoneOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import LeadStatusSelect from "./LeadStatusSelect";
import LeadFollowUpCell from "./LeadFollowUpCell";
import PermissionGate from "../../../routes/PermissionGate";
import CopyablePhoneCell from "../../../components/CopyablePhoneCell";
import BulkDeleteLeadsModal from "./BulkDeleteLeadsModal";
import { LEAD_STATUS_LABELS, CLIENT_TYPE_LABELS, MAX_BULK_DELETE_LEADS } from "../constants/lead.constants";
import { formatDate } from "../../../utils/date.utils";
import { money } from "../../../utils/currency.utils";
import { StatusTag } from "../../../components/ui/StatusTag";
import { EmptyState } from "../../../components/ui/SectionCard";
import { ink, tones } from "../../../theme/tokens";

function isOverdue(followUpDate) {
  return followUpDate && new Date(followUpDate) < new Date();
}

/**
 * Table View per leads-customer-functional-spec.md: Contact (name + phone),
 * Company, Status, Source, Owner, Follow-up, Budget, Created columns; status
 * changes via an inline dropdown; overdue follow-ups highlighted red. Row
 * actions (hot toggle, assign owner, quick call-log) are quick actions
 * available without opening the detail slide-over, per the spec's "Quick
 * Actions (from list/board)". Checkbox row selection + a bulk-action toolbar
 * (shown once at least one row is selected) mirror the identical pattern
 * already established in `CustomersTable.jsx`.
 *
 * Bulk Delete (14 Dec 2026, after every lead was bulk-deleted from here on
 * 10 Dec): shown only when `canBulkDelete` (the admin ROLE — not the
 * leads.delete permission), disabled above MAX_BULK_DELETE_LEADS selected,
 * and confirmed by typing the count in BulkDeleteLeadsModal.
 */
function LeadsTable({
  leads,
  isLoading,
  users,
  canEdit,
  canReassignOwner,
  canBulkDelete,
  onRequestStatusChange,
  onToggleHot,
  onAssignOwner,
  onRescheduleFollowUp,
  onLogCall,
  selectedRowKeys,
  onSelectionChange,
  onBulkAssignOwner,
  onBulkDelete,
  isBulkActing,
}) {
  const navigate = useNavigate();
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = useState(false);
  const selectedCount = selectedRowKeys.length;
  const tooManyToDelete = selectedCount > MAX_BULK_DELETE_LEADS;

  async function handleConfirmBulkDelete() {
    await onBulkDelete();
    setIsBulkDeleteOpen(false);
  }

  const userNameById = new Map(users.map((user) => [user._id, user.name]));

  const columns = [
    {
      title: "Contact",
      dataIndex: "name",
      render: (name, lead) => (
        <div>
          {/* No hot-fire icon here — the Actions column's toggle already
              shows it (orange when hot, grey outline when not); showing it
              a second time next to the name was a duplicate, per this
              task's own instruction. */}
          <span className="flex items-center gap-1 font-medium text-ink-900">{name}</span>
          <CopyablePhoneCell phone={lead.phone} />
        </div>
      ),
    },
    {
      title: "Company",
      dataIndex: "companyName",
      className: "leads-company-cell",
      render: (value) => value || "—",
    },
    {
      title: "Status",
      dataIndex: "status",
      render: (_, lead) =>
        canEdit ? (
          <LeadStatusSelect lead={lead} onRequestChange={onRequestStatusChange} />
        ) : (
          <StatusTag domain="lead" status={lead.status}>{LEAD_STATUS_LABELS[lead.status]}</StatusTag>
        ),
    },
    { title: "Source", dataIndex: "source", render: (value) => value || "—" },
    {
      title: "Client Type",
      dataIndex: "clientType",
      render: (value) => CLIENT_TYPE_LABELS[value] || "—",
    },
    {
      title: "Owner",
      dataIndex: "ownerId",
      render: (ownerId, lead) => {
        // `GET /users/dropdown` only returns active users
        // (`user.service.js#listUsersForDropdown`, `isActive: true`) — a
        // lead owned by a since-deactivated user has no matching entry
        // here. Left alone, AntD's `<Select>` falls back to rendering the
        // raw `value` (the owner's ObjectId) when it can't find a matching
        // option's label — the exact bug this guards against. A synthetic
        // "Unknown user" option keeps the Select always showing real text,
        // never a raw id, while `disabled` prevents actually assigning
        // ownership back onto a placeholder.
        const knownOwnerOptions = users.map((user) => ({ value: user._id, label: user.name }));
        const ownerIsKnown = !ownerId || userNameById.has(ownerId);
        const options = ownerIsKnown
          ? knownOwnerOptions
          : [...knownOwnerOptions, { value: ownerId, label: "Unknown user", disabled: true }];

        if (!canReassignOwner) {
          return userNameById.get(ownerId) || (ownerId ? "Unknown user" : "—");
        }

        // While the directory is still loading, `users` is `[]` — every
        // owner would otherwise look "unknown" for a moment. A plain
        // loading placeholder avoids ever rendering the Select (and its
        // raw-value fallback) before there's real data to resolve against.
        if (users.length === 0) {
          return <span className="text-ink-500">Loading…</span>;
        }

        return (
          <Select
            size="small"
            value={ownerId}
            style={{ minWidth: 110 }}
            options={options}
            onClick={(event) => event.stopPropagation()}
            onChange={(newOwnerId) => onAssignOwner(lead, newOwnerId)}
          />
        );
      },
    },
    {
      title: "Follow-up",
      dataIndex: "followUpDate",
      className: "leads-followup-cell",
      // Inline-editable when the caller holds `leads.edit` — same
      // permission check already gating the Status dropdown, per this
      // task's own instruction to reuse it rather than introducing a
      // separate check. Read-only rendering (no grant) is unchanged from
      // before.
      render: (value, lead) =>
        canEdit ? (
          <LeadFollowUpCell lead={lead} onReschedule={onRescheduleFollowUp} />
        ) : value ? (
          <span className={isOverdue(value) ? "font-medium text-danger-fg" : ""}>
            {formatDate(value)}
          </span>
        ) : (
          "—"
        ),
    },
    {
      title: "Budget",
      dataIndex: "budget",
      className: "leads-budget-cell",
      align: "right",
      // Indian grouping (₹1,50,000) from the shared formatter, right-aligned.
      render: (value) => money(value),
    },
    {
      title: "Created",
      dataIndex: "createdAt",
      render: (value) => formatDate(value),
    },
    {
      title: "Actions",
      key: "actions",
      align: "right",
      fixed: "right",
      render: (_, lead) => (
        <PermissionGate module="leads" action="edit">
          <Space size={0}>
            <Tooltip title="Log Call">
              <Button
                type="text"
                icon={<PhoneOutlined />}
                aria-label="Log Call"
                onClick={(event) => {
                  event.stopPropagation();
                  onLogCall(lead);
                }}
              />
            </Tooltip>
            <Tooltip title={lead.isHot ? "Remove Hot" : "Mark as Hot"}>
              {/* Inline `style`, not a Tailwind className — AntD's `Button`
                  sets its own icon color via injected CSS that a plain
                  utility class loses to (same fix as LeadDetailContent.jsx's
                  hot-toggle button). */}
              <Button
                type="text"
                icon={
                  lead.isHot ? (
                    <FireFilled style={{ color: tones.orange.solid }} />
                  ) : (
                    <FireOutlined style={{ color: ink[400] }} />
                  )
                }
                aria-label={lead.isHot ? "Remove Hot" : "Mark as Hot"}
                onClick={(event) => {
                  event.stopPropagation();
                  onToggleHot(lead);
                }}
              />
            </Tooltip>
          </Space>
        </PermissionGate>
      ),
    },
  ];

  return (
    <div>
      {selectedRowKeys.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-navy-100 bg-navy-50 px-4 py-2">
          <span className="text-sm font-medium text-navy-800">{selectedRowKeys.length} selected</span>
          {canReassignOwner && (
            <Select
              size="small"
              placeholder="Assign owner…"
              style={{ minWidth: 160 }}
              options={users.map((user) => ({ value: user._id, label: user.name }))}
              disabled={isBulkActing}
              onChange={onBulkAssignOwner}
            />
          )}
          {canBulkDelete && (
            <Button
              size="small"
              danger
              loading={isBulkActing}
              disabled={tooManyToDelete}
              onClick={() => setIsBulkDeleteOpen(true)}
            >
              {tooManyToDelete ? `Select up to ${MAX_BULK_DELETE_LEADS} leads to delete` : "Delete"}
            </Button>
          )}
        </div>
      )}

      {canBulkDelete && (
        <BulkDeleteLeadsModal
          open={isBulkDeleteOpen && !tooManyToDelete && selectedCount > 0}
          count={selectedCount}
          onCancel={() => setIsBulkDeleteOpen(false)}
          onConfirm={handleConfirmBulkDelete}
          isSubmitting={isBulkActing}
        />
      )}

      <Table
        rowKey="_id"
        className="app-data-table"
        // Skeleton rows on the first load instead of a lone spinner; a refetch
        // over rows already shown keeps the light overlay.
        loading={isLoading && leads.length > 0}
        locale={{
          emptyText: isLoading ? (
            <Skeleton active title={false} paragraph={{ rows: 6 }} className="px-2 py-3" />
          ) : (
            <EmptyState title="No leads found" description="Try another search or filter, or add a new lead." />
          ),
        }}
        dataSource={leads}
        columns={columns}
        rowSelection={{
          selectedRowKeys,
          onChange: onSelectionChange,
        }}
        onRow={(lead) => ({
          onClick: (event) => {
            // AntD portals dropdown/picker popups to <body>, outside the row's
            // DOM — clicking an option or the DatePicker's "OK" button still
            // bubbles here. Skip navigation when the click actually landed in
            // one of those popups rather than on the row itself.
            if (
              event.target.closest(
                ".ant-select-dropdown, .ant-picker-dropdown, .ant-dropdown, .ant-popover"
              )
            ) {
              return;
            }
            navigate(`/leads/${lead._id}`);
          },
          className: "cursor-pointer",
        })}
        pagination={{ pageSize: 20 }}
        scroll={{ x: "max-content" }}
        // Without `sticky`, the horizontal scrollbar only lives at the
        // table's own bottom edge — on a long list you have to scroll the
        // whole page down just to reach it. `sticky` keeps both the header
        // and the x-scrollbar pinned to the viewport while the table is in
        // view; `offsetHeader` matches `.app-topbar-height`'s fixed 48px so
        // the sticky table header doesn't slide under the fixed app header
        // (64 px since the 2026-12 app shell).
        sticky={{ offsetHeader: 64 }}
      />
    </div>
  );
}

export default LeadsTable;
