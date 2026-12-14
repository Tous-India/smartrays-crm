import { useState } from "react";
import { Modal, Input } from "antd";

/**
 * The bulk-delete confirm (14 Dec 2026, after every lead was bulk-deleted
 * from this table on 10 Dec with a single click-through confirm). The admin
 * has to type the number of leads being deleted; the Delete button stays
 * disabled until it matches. The typed number goes to the server as
 * `confirmCount`, which refuses a request where it does not equal the
 * number of ids.
 */
function BulkDeleteLeadsModal({ open, count, onCancel, onConfirm, isSubmitting }) {
  const [typed, setTyped] = useState("");
  const matches = typed.trim() === String(count);

  function close() {
    setTyped("");
    onCancel();
  }

  async function handleOk() {
    if (!matches) {
      return;
    }
    await onConfirm(Number(typed.trim()));
    setTyped("");
  }

  return (
    <Modal
      title={`Delete ${count} ${count === 1 ? "lead" : "leads"}?`}
      open={open}
      onOk={handleOk}
      onCancel={close}
      okText="Delete"
      okButtonProps={{ danger: true, disabled: !matches }}
      confirmLoading={isSubmitting}
      destroyOnHidden
    >
      <p className="mb-3 text-sm text-ink-700">
        The selected leads will be removed from every list, report and count. The admin can restore them from
        Deleted leads.
      </p>
      <label htmlFor="bulk-delete-leads-count" className="mb-1 block text-sm font-medium text-ink-900">
        Type {count} to confirm
      </label>
      <Input
        id="bulk-delete-leads-count"
        inputMode="numeric"
        autoComplete="off"
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
        onPressEnter={handleOk}
      />
    </Modal>
  );
}

export default BulkDeleteLeadsModal;
