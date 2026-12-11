import { Modal, Form, Input } from "antd";
import { validatedValues } from "../../../utils/form.utils";

/**
 * Backend requires `lostReason` whenever `status` is set to `lost`
 * (`lead.validation.js#validateStatusChangeInput`) — this collects it BEFORE
 * the status-change call is made, whether the trigger was a board drag or a
 * detail-page "Lost" button, so the API call never fails silently after a
 * drag has already visually "succeeded".
 */
function LostReasonModal({ open, leadName, onCancel, onConfirm, isSubmitting }) {
  const [form] = Form.useForm();

  async function handleOk() {
    const values = await validatedValues(form);
    if (!values) {
      return;
    }
    await onConfirm(values.lostReason);
    form.resetFields();
  }

  function handleCancel() {
    form.resetFields();
    onCancel();
  }

  return (
    <Modal
      title={`Mark "${leadName}" as Not eligible`}
      open={open}
      onOk={handleOk}
      onCancel={handleCancel}
      confirmLoading={isSubmitting}
      okText="Mark as Not eligible"
      okButtonProps={{ danger: true }}
    >
      <Form form={form} layout="vertical">
        <Form.Item
          label="Reason"
          name="lostReason"
          rules={[{ required: true, message: "Please write why this lead is not eligible" }]}
        >
          <Input.TextArea rows={3} placeholder="Why is this lead not eligible?" />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export default LostReasonModal;
