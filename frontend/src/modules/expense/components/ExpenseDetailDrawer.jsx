import { useState } from "react";
import { App, Button, Descriptions, Drawer, Image, Input, Modal, Space, Tag } from "antd";
import { FilePdfOutlined } from "@ant-design/icons";
import useSessionStore from "../../../store/sessionStore";
import { can } from "../../../utils/permission.utils";
import { useIsPhone } from "../../../hooks/useIsPhone";
import { approveExpense, deleteExpense, markPaidBack, rejectExpense } from "../api/expenseApi";
import { STATUS_TAGS, formatAmount, formatDay } from "../constants/expense.constants";

/**
 * One expense, its receipt and what the viewer may do with it (2026-12-07).
 * The server decides every action; the buttons only show where it would say
 * yes: a manager deciding for their own team, never their own claim.
 */
function ExpenseDetailDrawer({ expense, onClose, onChanged }) {
  const { message } = App.useApp();
  const isPhone = useIsPhone();
  const user = useSessionStore((state) => state.user);
  const [busy, setBusy] = useState(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteReason, setDeleteReason] = useState("");

  if (!expense) return null;

  const isMine = expense.employeeId && String(expense.employeeId._id) === String(user?._id);
  const isPendingClaim = expense.kind === "claim" && expense.status === "pending";
  const canDecide = isPendingClaim && can(user, "expenses", "approve") && (!isMine || user?.role === "admin");
  const canPayBack = expense.kind === "claim" && expense.status === "approved" && !expense.paidBackAt && can(user, "expenses", "record");
  const canWithdraw = isPendingClaim && isMine;
  const canDelete = !canWithdraw && can(user, "expenses", "delete");

  async function run(key, action, success) {
    setBusy(key);
    try {
      await action();
      message.success(success);
      onChanged();
      return true;
    } catch (error) {
      message.error(error.response?.data?.message || "That did not work. Please try again.");
      return false;
    } finally {
      setBusy(null);
    }
  }

  const tag = STATUS_TAGS[expense.status];
  const items = [
    { key: "amount", label: "Amount", children: <strong>{formatAmount(expense.amount)}</strong> },
    { key: "date", label: "Date", children: formatDay(expense.date) },
    { key: "category", label: "Category", children: expense.categoryLabel },
    { key: "mode", label: "Paid by", children: expense.paymentModeLabel },
    { key: "paidTo", label: "Paid to", children: expense.paidTo || "—" },
    {
      key: "who",
      label: expense.kind === "claim" ? "Claimed by" : "Recorded by",
      children: expense.kind === "claim" ? expense.employeeId?.name || "—" : `${expense.recordedBy?.name || "—"} (company expense)`,
    },
    // Only when the office filed it for them (15 Dec 2026).
    ...(expense.kind === "claim" && expense.recordedBy && String(expense.recordedBy._id) !== String(expense.employeeId?._id)
      ? [{ key: "enteredBy", label: "Entered by", children: expense.recordedBy.name }]
      : []),
    { key: "customer", label: "Customer", children: expense.customerId?.companyName || "—" },
    { key: "project", label: "Project", children: expense.projectId?.name || "—" },
    { key: "notes", label: "Notes", children: expense.notes || "—" },
  ];
  if (expense.kind === "claim" && expense.decidedBy) {
    items.push({
      key: "decided",
      label: expense.status === "approved" ? "Approved by" : "Rejected by",
      children: `${expense.decidedBy.name}, ${formatDay(expense.decidedAt)}`,
    });
  }
  if (expense.rejectionReason) items.push({ key: "reason", label: "Why rejected", children: expense.rejectionReason });
  if (expense.kind === "claim" && expense.status === "approved") {
    items.push({
      key: "paidBack",
      label: "Paid back",
      children: expense.paidBackAt ? `${formatDay(expense.paidBackAt)} by ${expense.paidBackBy?.name || "—"}` : "Not yet",
    });
  }

  return (
    <Drawer
      open
      onClose={onClose}
      width={isPhone ? "100%" : 520}
      title={
        <Space wrap>
          <span>{expense.kind === "claim" ? "Expense claim" : "Company expense"}</span>
          <Tag color={tag.color}>{tag.label}</Tag>
        </Space>
      }
    >
      <Descriptions column={1} size="small" bordered items={items} />

      <div className="mt-4">
        <div className="mb-2 font-medium">Receipt</div>
        {expense.receiptUrl ? (
          <Image src={expense.receiptUrl} alt="Receipt" className="max-h-80 rounded-lg border border-ink-200" />
        ) : expense.receiptPdfUrl ? (
          <Button icon={<FilePdfOutlined />} href={expense.receiptPdfUrl} target="_blank" rel="noreferrer">
            Open the receipt (PDF)
          </Button>
        ) : (
          <span className="text-ink-500">No receipt photo.</span>
        )}
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {canDecide && (
          <>
            <Button
              type="primary"
              size="large"
              loading={busy === "approve"}
              onClick={() => run("approve", () => approveExpense(expense._id), "Claim approved")}
            >
              Approve
            </Button>
            <Button danger size="large" onClick={() => setRejecting(true)}>
              Reject
            </Button>
          </>
        )}
        {canPayBack && (
          <Button size="large" loading={busy === "paidBack"} onClick={() => run("paidBack", () => markPaidBack(expense._id), "Marked as paid back")}>
            Mark paid back
          </Button>
        )}
        {canWithdraw && (
          <Button
            danger
            size="large"
            loading={busy === "withdraw"}
            onClick={() =>
              Modal.confirm({
                title: "Withdraw this claim?",
                content: "It will no longer wait for approval.",
                okText: "Withdraw",
                okButtonProps: { danger: true },
                onOk: () => run("withdraw", () => deleteExpense(expense._id), "Claim withdrawn"),
              })
            }
          >
            Withdraw claim
          </Button>
        )}
        {canDelete && (
          <Button danger size="large" onClick={() => setDeleting(true)}>
            Delete
          </Button>
        )}
      </div>

      <Modal
        open={rejecting}
        title="Reject this claim"
        okText="Reject"
        okButtonProps={{ danger: true, disabled: !reason.trim(), loading: busy === "reject" }}
        onCancel={() => setRejecting(false)}
        onOk={async () => {
          if (await run("reject", () => rejectExpense(expense._id, reason.trim()), "Claim rejected")) {
            setRejecting(false);
            setReason("");
          }
        }}
      >
        <p className="mb-2">Say why, so {expense.employeeId?.name || "they"} know what to fix.</p>
        <Input.TextArea rows={3} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="e.g. The receipt is not readable" />
      </Modal>

      <Modal
        open={deleting}
        title="Delete this expense"
        okText="Delete"
        okButtonProps={{ danger: true, loading: busy === "delete" }}
        onCancel={() => setDeleting(false)}
        onOk={async () => {
          if (await run("delete", () => deleteExpense(expense._id, deleteReason.trim()), "Expense deleted")) {
            setDeleting(false);
            setDeleteReason("");
          }
        }}
      >
        <p className="mb-2">It leaves every list and total. It is kept in the records, marked deleted.</p>
        <Input.TextArea rows={2} value={deleteReason} onChange={(event) => setDeleteReason(event.target.value)} placeholder="Reason (optional)" />
      </Modal>
    </Drawer>
  );
}

export default ExpenseDetailDrawer;
