import { useMemo } from "react";
import { Table } from "antd";
import SectionCard, { EmptyState } from "../../../components/ui/SectionCard";
import useUserDirectory from "../../../hooks/useUserDirectory";
import useCustomerPayments from "../hooks/useCustomerPayments";
import RecordPaymentButton from "../../payment/components/RecordPaymentButton";
import { PaymentMethod, ProofLink } from "../../payment/components/PaymentProof";
import { formatPaymentDate, formatPaymentAmount } from "../../payment/utils/paymentFormat";

/**
 * Payments section on the Customer Detail Page (§7.70) — this customer's
 * own cash log, and the second entry point for recording one.
 *
 * READING is gated where the data is: `GET /customers/:id/payments` needs
 * `customers.view`, so anyone who can open this page sees the list.
 * RECORDING still goes through `POST /payments`, which needs
 * `payments.create` — admin-tier by template — so the button is gated on
 * that, not on the page's own permission. A viewer who can see the customer
 * but not record money sees the history and no button.
 *
 * The modal is `RecordPaymentModal` in FIXED-CUSTOMER mode: the customer is
 * this page's, so it is rendered as a label rather than the search picker,
 * and the Contact options are the page's already-loaded `contacts`.
 *
 * `useUserDirectory` is fetched HERE because this page did not load users
 * before — it is needed both for the Collected By column and for the modal's
 * Collected By default, which must not be set until the list has resolved.
 */
function CustomerPaymentsSection({ customer, contacts }) {
  const { users } = useUserDirectory();
  const { payments, isLoading, refetch } = useCustomerPayments(customer._id);

  const userNameById = useMemo(() => new Map(users.map((user) => [user._id, user.name])), [users]);
  const contactNameById = useMemo(() => new Map(contacts.map((contact) => [contact._id, contact.name])), [contacts]);

  const columns = [
    {
      title: "Date",
      dataIndex: "date",
      render: formatPaymentDate,
    },
    {
      title: "Contact",
      key: "contact",
      // Live name while the contact still exists (a corrected spelling
      // should show), the write-time snapshot once it is gone. Contact
      // deletion is a hard delete, so the snapshot is the only thing that
      // survives it.
      render: (_, payment) => contactNameById.get(payment.contactId) || payment.contactName || "—",
    },
    {
      title: "Amount",
      dataIndex: "amount",
      align: "right",
      render: formatPaymentAmount,
    },
    {
      title: "Method",
      key: "method",
      render: (_, payment) => <PaymentMethod payment={payment} />,
    },
    {
      title: "Proof",
      key: "proof",
      render: (_, payment) => <ProofLink payment={payment} />,
    },
    {
      title: "Notes",
      dataIndex: "notes",
      render: (value) => value || "—",
    },
    {
      title: "Collected By",
      dataIndex: "collectedBy",
      render: (collectedBy) => (collectedBy ? userNameById.get(collectedBy) || "—" : "—"),
    },
  ];

  return (
    <SectionCard
      title="Payments"
      className="mb-4 !h-auto"
      data-testid="customer-payments-section"
      extra={
        <RecordPaymentButton
          users={users}
          onRecorded={refetch}
          fixedCustomer={customer}
          fixedCustomerContacts={contacts}
          buttonProps={{ size: "small" }}
        />
      }
    >
      <Table
        rowKey="_id"
        size="small"
        loading={isLoading}
        dataSource={payments}
        columns={columns}
        pagination={false}
        locale={{ emptyText: <EmptyState compact title="No payments recorded yet" /> }}
        scroll={{ x: "max-content" }}
      />
    </SectionCard>
  );
}

export default CustomerPaymentsSection;
