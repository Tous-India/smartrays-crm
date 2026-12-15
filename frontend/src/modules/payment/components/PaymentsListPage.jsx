import { useEffect, useMemo, useState } from "react";
import { Segmented, Result, App } from "antd";
import { usePermission } from "../../../hooks/usePermission";
import useUserDirectory from "../../../hooks/useUserDirectory";
import usePayments from "../hooks/usePayments";
import useCustomerDirectory from "../hooks/useCustomerDirectory";
import { updatePayment, deletePayment } from "../api/paymentApi";
import { PAYMENT_DATE_FILTER_OPTIONS, computePaymentDateRange } from "../utils/paymentDateFilters";
import PaymentsTable from "./PaymentsTable";
import PageHeader from "../../../components/ui/PageHeader";
import RecordPaymentButton from "./RecordPaymentButton";
import EditPaymentModal from "./EditPaymentModal";
import DeletePaymentModal from "./DeletePaymentModal";
import PaymentAuditLogModal from "./PaymentAuditLogModal";

const PAGE_SIZE = 20;

/**
 * `/payments` — admin-only (§5's matrix: `payments.view`/`create` are "–"
 * for every other role, no ownership scoping at all). `usePermission` + a
 * 403 `Result` gates the whole page, the same pattern `AttendanceTeamPage`
 * already uses. `embedded` is the Payments page's "All payments" tab: that
 * page has the header and the Record payment button, and changes
 * `reloadToken` after a save.
 */
function PaymentsListPage({ embedded = false, reloadToken = 0 }) {
  const { message } = App.useApp();
  const canView = usePermission("payments", "view");
  const [activeFilter, setActiveFilter] = useState("today");
  const [page, setPage] = useState(1);
  const [editingPayment, setEditingPayment] = useState(null);
  const [isEditSubmitting, setIsEditSubmitting] = useState(false);
  const [deletingPayment, setDeletingPayment] = useState(null);
  const [isDeleteSubmitting, setIsDeleteSubmitting] = useState(false);
  const [historyPayment, setHistoryPayment] = useState(null);

  const { users } = useUserDirectory();
  const { customers } = useCustomerDirectory();

  const dateRange = computePaymentDateRange(activeFilter);
  const filters = { ...dateRange, page, limit: PAGE_SIZE };

  const { payments, total, isLoading, refetch } = usePayments(filters, { enabled: canView });

  useEffect(() => {
    if (reloadToken) refetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadToken]);

  const userNameById = useMemo(() => new Map(users.map((user) => [user._id, user.name])), [users]);
  const customerNameById = useMemo(
    () => new Map(customers.map((customer) => [customer._id, customer.companyName])),
    [customers]
  );

  function handleFilterChange(key) {
    setActiveFilter(key);
    setPage(1);
  }

  async function handleEditPayment(payload) {
    setIsEditSubmitting(true);

    try {
      await updatePayment(editingPayment._id, payload);
      message.success("Payment updated");
      setEditingPayment(null);
      refetch();
    } finally {
      setIsEditSubmitting(false);
    }
  }

  async function handleDeletePayment(reason) {
    setIsDeleteSubmitting(true);

    try {
      await deletePayment(deletingPayment._id, reason);
      message.success("Payment deleted");
      setDeletingPayment(null);
      refetch();
    } finally {
      setIsDeleteSubmitting(false);
    }
  }

  if (!canView) {
    return <Result status="403" title="Not authorized" subTitle="You do not have permission to view payments." />;
  }

  return (
    <div>
      {!embedded && (
        <PageHeader
          title="Payments"
          description="Every payment received from customers, by date."
          extra={<RecordPaymentButton users={users} onRecorded={refetch} buttonProps={{ type: "primary" }} />}
        />
      )}

      {/* The date filter scrolls in its own box (index.css#app-segmented-scroll),
          so at 390 px it never pushes the page sideways. */}
      <div className="mb-4 flex flex-wrap items-center gap-2" data-testid="payments-toolbar">
        <div className="app-segmented-scroll max-w-full">
          <Segmented
            value={activeFilter}
            onChange={handleFilterChange}
            options={PAYMENT_DATE_FILTER_OPTIONS.map((option) => ({ value: option.key, label: option.label }))}
          />
        </div>
      </div>

      <PaymentsTable
        payments={payments}
        isLoading={isLoading}
        total={total}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        customerNameById={customerNameById}
        userNameById={userNameById}
        onEdit={setEditingPayment}
        onDelete={setDeletingPayment}
        onViewHistory={setHistoryPayment}
      />

      <EditPaymentModal
        open={Boolean(editingPayment)}
        payment={editingPayment}
        onCancel={() => setEditingPayment(null)}
        onSubmit={handleEditPayment}
        isSubmitting={isEditSubmitting}
        users={users}
      />

      <DeletePaymentModal
        open={Boolean(deletingPayment)}
        payment={deletingPayment}
        onCancel={() => setDeletingPayment(null)}
        onSubmit={handleDeletePayment}
        isSubmitting={isDeleteSubmitting}
      />

      <PaymentAuditLogModal
        open={Boolean(historyPayment)}
        payment={historyPayment}
        onCancel={() => setHistoryPayment(null)}
        userNameById={userNameById}
      />
    </div>
  );
}

export default PaymentsListPage;
