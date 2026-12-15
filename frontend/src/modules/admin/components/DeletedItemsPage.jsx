import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { App, Button, Popconfirm, Result, Table, Tabs } from "antd";
import { HistoryOutlined, UndoOutlined } from "@ant-design/icons";
import PageHeader from "../../../components/ui/PageHeader";
import { EmptyState, ErrorState } from "../../../components/ui/SectionCard";
import useSessionStore from "../../../store/sessionStore";
import useIsPhone from "../../../hooks/useIsPhone";
import { formatDate, formatDateTime } from "../../../utils/date.utils";
import { ROUTE_PATHS } from "../../../constants/routePaths.constants";
import {
  listDeletedLeads,
  restoreLead,
  listDeletedCustomers,
  restoreCustomer,
  listDeletedProjects,
  restoreProject,
  listDeletedPayments,
  restorePayment,
  listDeletedUsers,
  restoreUser,
} from "../api/adminApi";
import { roleLabel } from "./auditLabels";

const rupees = (amount) => `₹${Number(amount || 0).toLocaleString("en-IN")}`;
// A record hidden by an approved clean-up has no person, only the reason.
const deletedByText = (row) => row.deletedBy?.name || row.deleteReason || "—";
const paymentClient = (payment) => payment.customerId?.companyName || payment.manualClientName || "—";

/**
 * One entry per kind of record: how to load and restore it, how a row is
 * named, and the extra columns it shows. Every endpoint is admin only.
 */
const TYPES = {
  lead: {
    tab: "Leads",
    noun: "lead",
    load: listDeletedLeads,
    restore: restoreLead,
    name: (lead) => lead.name,
    detail: (lead) => lead.companyName || "—",
    restoreNote: "It goes back into the Leads list, reports and counts.",
    columns: [
      { title: "Name", dataIndex: "name", render: (name) => <span className="font-medium text-ink-900">{name}</span> },
      { title: "Company", dataIndex: "companyName", render: (value) => value || "—" },
    ],
  },
  customer: {
    tab: "Customers",
    noun: "customer",
    load: listDeletedCustomers,
    restore: restoreCustomer,
    name: (customer) => customer.companyName,
    detail: (customer) => customer.phone || customer.email || "—",
    restoreNote: "It comes back with its contacts, projects and payments.",
    columns: [
      { title: "Customer", dataIndex: "companyName", render: (name) => <span className="font-medium text-ink-900">{name}</span> },
      { title: "Phone", dataIndex: "phone", render: (value) => value || "—" },
    ],
  },
  project: {
    tab: "Projects",
    noun: "project",
    load: listDeletedProjects,
    restore: restoreProject,
    name: (project) => project.name,
    detail: (project) => project.customerId?.companyName || "—",
    restoreNote: "It goes back into the Projects list and totals.",
    columns: [
      { title: "Project", dataIndex: "name", render: (name) => <span className="font-medium text-ink-900">{name}</span> },
      { title: "Customer", key: "customer", render: (_, project) => project.customerId?.companyName || "—" },
    ],
  },
  payment: {
    tab: "Payments",
    noun: "payment",
    load: listDeletedPayments,
    restore: restorePayment,
    name: (payment) => `${rupees(payment.amount)} from ${paymentClient(payment)}`,
    detail: (payment) => (payment.deletionReason ? `Reason: ${payment.deletionReason}` : formatDate(payment.date)),
    restoreNote: "It counts again in totals and reports.",
    columns: [
      { title: "Amount", dataIndex: "amount", render: (amount) => <span className="font-medium text-ink-900">{rupees(amount)}</span> },
      { title: "From", key: "client", render: (_, payment) => paymentClient(payment) },
      { title: "Paid on", dataIndex: "date", render: (value) => formatDate(value) },
      { title: "Reason", dataIndex: "deletionReason", render: (value) => value || "—" },
    ],
  },
  user: {
    tab: "Users",
    noun: "user",
    load: listDeletedUsers,
    restore: restoreUser,
    name: (user) => user.name,
    detail: (user) => user.email || "—",
    restoreNote: "They come back inactive — reactivate them in User Management to let them sign in.",
    columns: [
      { title: "Name", dataIndex: "name", render: (name) => <span className="font-medium text-ink-900">{name}</span> },
      { title: "Email", dataIndex: "email", render: (value) => value || "—" },
      { title: "Role", dataIndex: "role", render: (value) => roleLabel(value) || "—" },
    ],
  },
};

const TYPE_KEYS = Object.keys(TYPES);

function DeletedList({ type }) {
  const config = TYPES[type];
  const { message } = App.useApp();
  const isPhone = useIsPhone();
  const [rows, setRows] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [restoringId, setRestoringId] = useState(null);

  // State is only set once the request settles, never synchronously inside
  // the effect, so loading starts true and simply turns off.
  const load = useCallback(
    () =>
      config
        .load()
        .then((response) => {
          setRows(response.data.data || []);
          setError(null);
        })
        .catch((err) => setError(err?.response?.data?.message || `Couldn't load deleted ${config.tab.toLowerCase()}`))
        .finally(() => setIsLoading(false)),
    [config]
  );

  useEffect(() => {
    load();
  }, [load]);

  async function handleRestore(row) {
    setRestoringId(row._id);
    try {
      await config.restore(row._id);
      message.success(`${config.name(row)} restored`);
      await load();
    } catch (err) {
      message.error(err?.response?.data?.message || `Failed to restore the ${config.noun}`);
    } finally {
      setRestoringId(null);
    }
  }

  function restoreButton(row) {
    return (
      <Popconfirm
        title={`Restore ${config.name(row)}?`}
        description={config.restoreNote}
        okText="Restore"
        onConfirm={() => handleRestore(row)}
      >
        <Button size="small" icon={<UndoOutlined />} loading={restoringId === row._id}>
          Restore
        </Button>
      </Popconfirm>
    );
  }

  const empty = <EmptyState title={`No deleted ${config.tab.toLowerCase()}`} description="Nothing has been deleted." />;

  if (error) {
    return (
      <ErrorState
        message={error}
        onRetry={() => {
          setIsLoading(true);
          load();
        }}
      />
    );
  }

  if (isPhone) {
    if (isLoading) return <div className="py-8 text-center text-sm text-ink-500">Loading…</div>;
    if (rows.length === 0) return empty;
    return (
      <ul className="m-0 list-none space-y-2 p-0" aria-label={`Deleted ${config.tab.toLowerCase()}`}>
        {rows.map((row) => (
          <li key={row._id} className="flex items-start justify-between gap-3 rounded-lg border border-ink-200 bg-white p-3">
            <div className="min-w-0">
              <div className="break-words font-medium text-ink-900">{config.name(row)}</div>
              <div className="break-words text-sm text-ink-600">{config.detail(row)}</div>
              <div className="mt-1 text-xs text-ink-500">
                Deleted {formatDateTime(row.deletedAt)} by {deletedByText(row)}
              </div>
            </div>
            {restoreButton(row)}
          </li>
        ))}
      </ul>
    );
  }

  const columns = [
    ...config.columns,
    { title: "Deleted", dataIndex: "deletedAt", render: (value) => (value ? formatDateTime(value) : "—") },
    { title: "Deleted by", key: "deletedBy", render: (_, row) => deletedByText(row) },
    { title: "", key: "actions", align: "right", render: (_, row) => restoreButton(row) },
  ];

  return (
    <Table
      rowKey="_id"
      className="app-data-table"
      loading={isLoading}
      dataSource={rows}
      columns={columns}
      pagination={{ pageSize: 20, hideOnSinglePage: true }}
      scroll={{ x: "max-content" }}
      locale={{ emptyText: empty }}
    />
  );
}

/**
 * `/admin/deleted` (14 Dec 2026). Every deleted lead, customer, project, payment and
 * user in one place, each with Restore. The tab is in the URL (`?type=`), so
 * `/leads/deleted` lands on Leads. The admin ROLE only: anyone else gets
 * "Not authorized" and nothing is fetched.
 */
function DeletedItemsView() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get("type");
  const active = TYPE_KEYS.includes(requested) ? requested : "lead";

  return (
    <div>
      <PageHeader
        title="Deleted items"
        description="Leads, customers, projects, payments and users that were deleted. Restore puts them back. Only the admin sees this page."
        extra={
          <Link
            to={ROUTE_PATHS.AUDIT_LOG}
            className="inline-flex items-center gap-1 px-2 text-sm font-medium text-ink-700 hover:text-ink-900"
          >
            <HistoryOutlined /> Audit log
          </Link>
        }
      />
      <Tabs
        activeKey={active}
        onChange={(key) => setSearchParams({ type: key }, { replace: true })}
        items={TYPE_KEYS.map((key) => ({
          key,
          label: TYPES[key].tab,
          children: active === key ? <DeletedList type={key} /> : null,
        }))}
      />
    </div>
  );
}

function DeletedItemsPage() {
  const role = useSessionStore((state) => state.user?.role);

  if (role !== "admin") {
    return <Result status="403" title="Not authorized" subTitle="Only the admin can see deleted items." />;
  }

  return <DeletedItemsView />;
}

export default DeletedItemsPage;
