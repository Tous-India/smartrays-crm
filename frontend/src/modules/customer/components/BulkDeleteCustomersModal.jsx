import { useState } from "react";
import { Modal, Input, Alert } from "antd";

/**
 * Typed-count confirmation for a bulk customer delete (14 Dec 2026). On
 * 10 Dec every lead on production was deleted from a "select all → Delete"
 * toolbar with a one-click yes/no; this replaces that Popconfirm for
 * customers. Delete stays disabled until the admin types exactly how many
 * customers are selected, and that typed number is what the page sends as
 * `confirmCount` — the backend refuses the request unless it matches
 * (customer.service.js#assertBulkDeleteAllowed).
 *
 * Customers are soft-deleted: an admin can restore them, and nothing linked
 * to them (contacts, contracts, projects, payments) is removed.
 */
function BulkDeleteCustomersModal({ open, count, onCancel, onConfirm, isSubmitting }) {
  const [typed, setTyped] = useState("");
  const noun = count === 1 ? "customer" : "customers";
  const matches = typed.trim() === String(count);

  function handleCancel() {
    setTyped("");
    onCancel();
  }

  function handleOk() {
    if (!matches) {
      return;
    }
    setTyped("");
    onConfirm(Number(typed.trim()));
  }

  return (
    <Modal
      title={`Delete ${count} ${noun}?`}
      open={open}
      onCancel={handleCancel}
      onOk={handleOk}
      okText={`Delete ${count} ${noun}`}
      okButtonProps={{ danger: true, disabled: !matches }}
      confirmLoading={isSubmitting}
      destroyOnHidden
    >
      <Alert
        type="warning"
        showIcon
        className="mb-3"
        message={`${count} ${noun} will be removed from every list, report and picker.`}
        description="Their contacts, contracts, projects and payments are kept. An admin can restore a deleted customer."
      />
      <label htmlFor="bulk-delete-confirm-count" className="mb-1 block text-sm font-medium">
        Type {count} to confirm
      </label>
      <Input
        id="bulk-delete-confirm-count"
        inputMode="numeric"
        autoComplete="off"
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
        onPressEnter={handleOk}
      />
    </Modal>
  );
}

export default BulkDeleteCustomersModal;
