import { Modal, Form, Input } from "antd";

/**
 * A dedicated modal (not a bare `Popconfirm`), matching
 * `payment/components/DeletePaymentModal.jsx`'s exact pattern — this is a
 * permanent, unrecoverable action, so it needs a typed reason and explicit
 * warning text, not just a yes/no confirmation. Soft delete since 14 Dec 2026:
 * the user is kept (hidden, unable to sign in) and an admin can restore them.
 */
function DeleteUserModal({ open, user, onCancel, onSubmit, isSubmitting }) {
  const [form] = Form.useForm();

  async function handleOk() {
    let values;

    try {
      values = await form.validateFields();
    } catch {
      return;
    }

    await onSubmit(values.reason);
    form.resetFields();
  }

  function handleCancel() {
    form.resetFields();
    onCancel();
  }

  return (
    <Modal
      title="Delete User"
      open={open}
      onOk={handleOk}
      onCancel={handleCancel}
      confirmLoading={isSubmitting}
      okText="Delete"
      okButtonProps={{ danger: true }}
      destroyOnHidden
    >
      <p className="mb-3">
        This deletes {user?.name}. They can no longer sign in and disappear from every list and picker;
        their past records (leads, attendance, payments, etc.) are kept. An admin can restore them later.
      </p>

      <Form form={form} layout="vertical">
        <Form.Item
          label="Reason for deletion"
          name="reason"
          rules={[{ required: true, message: "A reason is required to delete a user" }]}
        >
          <Input.TextArea rows={2} placeholder="Why is this user being deleted?" />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export default DeleteUserModal;
