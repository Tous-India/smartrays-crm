import { useState } from "react";
import { Table, Tag, Space, Button, Skeleton } from "antd";
import { useNavigate } from "react-router-dom";
import useSessionStore from "../../../store/sessionStore";
import BulkDeleteCustomersModal from "./BulkDeleteCustomersModal";
import PermissionGate from "../../../routes/PermissionGate";
import CopyablePhoneCell from "../../../components/CopyablePhoneCell";
import CustomerStatusToggleButton from "./CustomerStatusToggleButton";
import { StatusTag } from "../../../components/ui/StatusTag";
import { EmptyState } from "../../../components/ui/SectionCard";
import {
  CUSTOMER_STATUS_LABELS,
  CONTRACT_TYPE_COLORS,
  CONTRACT_TYPE_LABELS,
  BULK_DELETE_MAX,
} from "../constants/customer.constants";
import { formatDate } from "../../../utils/date.utils";

/**
 * List View table per leads-customer-functional-spec.md: Company Name,
 * Contact, Owner, Type badges (derived from contracts — see
 * useCustomers.js), Source, Signed Up (sortable), Status columns; checkbox
 * row selection + bulk Mark Active/Mark Inactive/Delete, shown as a toolbar
 * (Delete: admin only, at most 20, typed-count confirmation — 14 Dec 2026)
 * above the table once at least one row is selected (Select All is antd
 * Table's own built-in header checkbox — no separate control needed for
 * that).
 *
 * **Contact column** — each customer's primary contact (`Contact.isPrimary:
 * true`), name on top + phone below with the same copy-to-clipboard button
 * as `LeadsTable.jsx`'s own Contact column (`CopyablePhoneCell`, extracted
 * from that table so both reuse the identical behavior). `customer.
 * primaryContact` comes pre-attached in the `GET /customers` list response
 * (`customer.service.js#attachPrimaryContacts`) — one extra query for the
 * whole page, not one per row, the same N+1 mistake already fixed on Leads.
 * `null` (no contact flagged primary, or no contacts at all) renders as
 * "—", not a broken/empty layout.
 *
 * **Actions column** — a per-row `CustomerStatusToggleButton`, the exact
 * same component (and thus the exact same `PATCH /customers/:id` call and
 * Popconfirm consequence text) the Customer Detail header already uses, so
 * this doesn't duplicate that logic. `onChanged` refetches the list so the
 * row's Status/Actions reflect the change immediately, no full page reload.
 */
function CustomersTable({
  customers,
  isLoading,
  users,
  selectedRowKeys,
  onSelectionChange,
  onBulkAction,
  isBulkActing,
  onChanged,
}) {
  const navigate = useNavigate();
  // Bulk delete is admin-only by ROLE (14 Dec 2026), not by the customers.delete
  // permission — a sales associate keeps single delete but never gets this.
  const isAdmin = useSessionStore((state) => state.user?.role === "admin");
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const tooManyToDelete = selectedRowKeys.length > BULK_DELETE_MAX;
  const userNameById = new Map(users.map((user) => [user._id, user.name]));

  const columns = [
    {
      title: "Company Name",
      dataIndex: "companyName",
      // A dedicated link, not a whole-row onClick — this table also has
      // checkbox row selection and a sortable column, and a full-row click
      // handler fights with both (checkbox clicks bubbling into navigation).
      render: (companyName, customer) => (
        <a className="font-medium" onClick={() => navigate(`/customers/${customer._id}`)}>{companyName}</a>
      ),
    },
    {
      title: "Contact",
      key: "contact",
      render: (_, customer) => {
        if (!customer.primaryContact) {
          return "—";
        }

        return (
          <div>
            <span className="flex items-center gap-1 text-ink-900">{customer.primaryContact.name}</span>
            <CopyablePhoneCell phone={customer.primaryContact.phone} />
          </div>
        );
      },
    },
    {
      title: "Owner",
      dataIndex: "ownerId",
      render: (ownerId) => userNameById.get(ownerId) || "—",
    },
    {
      title: "Type",
      dataIndex: "contractTypes",
      // Fixed width so a second type tag wraps under the first instead of
      // widening the table past 1440 px (Status then hid under fixed Actions).
      width: 120,
      render: (contractTypes) =>
        contractTypes && contractTypes.length > 0 ? (
          <Space size={4} wrap>
            {contractTypes.map((type) => (
              <Tag key={type} color={CONTRACT_TYPE_COLORS[type]}>
                {CONTRACT_TYPE_LABELS[type]}
              </Tag>
            ))}
          </Space>
        ) : (
          "—"
        ),
    },
    { title: "Source", dataIndex: "source", render: (value) => value || "—" },
    {
      title: "Signed Up",
      dataIndex: "signedUpAt",
      sorter: (a, b) => new Date(a.signedUpAt) - new Date(b.signedUpAt),
      render: (value) => (value ? formatDate(value) : "—"),
    },
    {
      title: "Status",
      dataIndex: "customerStatus",
      render: (status) => (
        <StatusTag domain="customer" status={status}>
          {CUSTOMER_STATUS_LABELS[status]}
        </StatusTag>
      ),
    },
    {
      title: "Actions",
      key: "actions",
      align: "right",
      fixed: "right",
      render: (_, customer) => (
        <div className="flex items-center justify-end gap-2">
          <PermissionGate module="customers" action="edit">
            <CustomerStatusToggleButton customer={customer} onChanged={onChanged} size="small" />
          </PermissionGate>
        </div>
      ),
    },
  ];

  return (
    <div>
      {selectedRowKeys.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-navy-100 bg-navy-50 px-4 py-2">
          <span className="text-sm font-medium text-navy-800">{selectedRowKeys.length} selected</span>
          <PermissionGate module="customers" action="edit">
            <Button size="small" loading={isBulkActing} onClick={() => onBulkAction("activate")}>
              Mark Active
            </Button>
          </PermissionGate>
          <PermissionGate module="customers" action="edit">
            <Button size="small" loading={isBulkActing} onClick={() => onBulkAction("deactivate")}>
              Mark Inactive
            </Button>
          </PermissionGate>
          {isAdmin && (
            <>
              <Button
                size="small"
                danger
                loading={isBulkActing}
                disabled={tooManyToDelete}
                onClick={() => setIsDeleteModalOpen(true)}
              >
                Delete
              </Button>
              {tooManyToDelete && (
                <span className="text-sm text-red-700">Select up to {BULK_DELETE_MAX} customers to delete</span>
              )}
            </>
          )}
        </div>
      )}

      <BulkDeleteCustomersModal
        open={isDeleteModalOpen}
        count={selectedRowKeys.length}
        isSubmitting={isBulkActing}
        onCancel={() => setIsDeleteModalOpen(false)}
        onConfirm={(confirmCount) => {
          setIsDeleteModalOpen(false);
          onBulkAction("delete", { confirmCount });
        }}
      />

      <Table
        rowKey="_id"
        // Missing here before (2026-07-31 fix) — Leads/Payments both already
        // have this (row density + card separation + the sticky-scrollbar
        // pastel-blue styling, styles/index.css), confirmed via a live
        // check that this table's own sticky scrollbar was still rendering
        // AntD's plain grey default, not an intentional omission.
        className="app-data-table"
        // Skeleton rows on the first load instead of a lone spinner.
        loading={isLoading && customers.length > 0}
        locale={{
          emptyText: isLoading ? (
            <Skeleton active title={false} paragraph={{ rows: 6 }} className="px-2 py-3" />
          ) : (
            <EmptyState title="No customers found" description="Try another search or filter, or add a customer." />
          ),
        }}
        dataSource={customers}
        columns={columns}
        rowSelection={{
          selectedRowKeys,
          onChange: onSelectionChange,
        }}
        pagination={{ pageSize: 20 }}
        scroll={{ x: "max-content" }}
        // See LeadsTable.jsx's own comment — `sticky` keeps the horizontal
        // scrollbar reachable at the viewport's bottom edge instead of only
        // at the table's own, and `offsetHeader` matches the fixed app
        // header's `.app-topbar-height` (64 px since the 2026-12 app shell)
        // so the table's own sticky header doesn't slide underneath it.
        sticky={{ offsetHeader: 64 }}
      />
    </div>
  );
}

export default CustomersTable;
