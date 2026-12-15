import { useEffect, useState } from "react";
import { Alert, Button, Modal, Form, InputNumber, Input, Select, Row, Col } from "antd";
import dayjs from "dayjs";
import DateTimePicker from "../../../components/DateTimePicker";
import { PAYMENT_MODES } from "../../expense/constants/expense.constants";
import { overPendingFrom, paymentErrorMessage } from "../utils/paymentRequest";

/**
 * Edit is scoped to amount/date/method/reference/notes/collectedBy only — customerId/
 * manualClientName/invoiceId (the payment's reconciliation identity, §7.9/
 * §11.3) are NOT editable here, matching the backend's own
 * `updatePayment` (payment.service.js), which silently ignores those
 * fields rather than allowing a payment to be re-pointed at a different
 * client/invoice after the fact. "Reason for edit" is required — enforced
 * both here (can't even submit without it) and again server-side.
 *
 * A refusal keeps the form and says why. An amount above what the project has
 * pending is a warning the admin can save through (owner, 15 Dec 2026).
 */
function EditPaymentModal({ open, payment, onCancel, onSubmit, isSubmitting, users }) {
  const [form] = Form.useForm();
  // { message, canConfirm }: why the last Save was not saved.
  const [problem, setProblem] = useState(null);

  useEffect(() => {
    if (open && payment) {
      setProblem(null);
      form.setFieldsValue({
        amount: payment.amount,
        date: payment.date ? dayjs(payment.date) : null,
        paymentMode: payment.paymentMode,
        referenceNo: payment.referenceNo,
        notes: payment.notes,
        collectedBy: payment.collectedBy,
        reason: undefined,
      });
    }
  }, [open, payment, form]);

  async function save(confirmOverPending) {
    let values;

    try {
      values = await form.validateFields();
    } catch {
      return;
    }

    setProblem(null);
    try {
      await onSubmit({
        amount: values.amount,
        date: values.date.toISOString(),
        // Left out while still unset (an older payment), so it stays as it is.
        paymentMode: values.paymentMode,
        referenceNo: values.referenceNo,
        notes: values.notes,
        collectedBy: values.collectedBy,
        reason: values.reason,
        ...(confirmOverPending && { confirmOverPending: true }),
      });
    } catch (error) {
      setProblem({ message: paymentErrorMessage(error), canConfirm: Boolean(overPendingFrom(error)?.canConfirm) });
      return;
    }

    form.resetFields();
  }

  function handleCancel() {
    form.resetFields();
    onCancel();
  }

  const userOptions = users.map((user) => ({ value: user._id, label: user.name }));

  return (
    <Modal
      title="Edit Payment"
      open={open}
      onOk={() => save(false)}
      onCancel={handleCancel}
      confirmLoading={isSubmitting}
      okText="Save"
      destroyOnHidden
    >
      <Form
        form={form}
        layout="vertical"
        className="[&_.ant-form-item]:!mb-4"
        // A different amount needs its own answer.
        onValuesChange={(changed) => "amount" in changed && setProblem(null)}
      >
        {/* Two columns from md up, one on phones (design system §6 Forms). */}
        <Row gutter={16}>
          <Col xs={24} md={12}>
            <Form.Item label="Amount" name="amount" rules={[{ required: true, message: "Amount is required" }]}>
              <InputNumber min={0} style={{ width: "100%" }} prefix="₹" />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            <Form.Item label="Date" name="date" rules={[{ required: true, message: "Date is required" }]}>
              <DateTimePicker style={{ width: "100%" }} />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          <Col xs={24} md={12}>
            <Form.Item label="Payment method" name="paymentMode">
              <Select options={PAYMENT_MODES} placeholder="Not recorded" />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            <Form.Item label="Reference no." name="referenceNo">
              <Input maxLength={100} placeholder="UTR or cheque no. (optional)" />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item label="Notes" name="notes">
          <Input.TextArea rows={2} />
        </Form.Item>

        <Form.Item label="Collected By" name="collectedBy">
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            options={userOptions}
            placeholder="Who physically collected this payment? (optional)"
          />
        </Form.Item>

        <Form.Item
          label="Reason for edit"
          name="reason"
          rules={[{ required: true, message: "A reason is required to edit a payment" }]}
        >
          <Input.TextArea rows={2} placeholder="Why is this payment being edited?" />
        </Form.Item>
      </Form>

      {problem && (
        <Alert
          showIcon
          type={problem.canConfirm ? "warning" : "error"}
          message={problem.message}
          action={
            problem.canConfirm && (
              <Button size="small" onClick={() => save(true)} loading={isSubmitting}>
                Save anyway
              </Button>
            )
          }
        />
      )}
    </Modal>
  );
}

export default EditPaymentModal;
