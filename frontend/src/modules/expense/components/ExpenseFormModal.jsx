import { useEffect, useMemo, useState } from "react";
import { App, Button, DatePicker, Form, Input, InputNumber, Modal, Select, Upload } from "antd";
import { CameraOutlined, DeleteOutlined, FilePdfOutlined, UploadOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { getLinkOptions, recordExpense, submitClaim } from "../api/expenseApi";
import { EXPENSE_CATEGORIES, PAYMENT_MODES } from "../constants/expense.constants";
import { fetchUserDropdown } from "../../../services/userDirectoryApi";

// The server checks the same (expense.service.js#storeReceipt).
const OWN_RECEIPT = {
  accept: "image/*",
  maxMb: 8,
  missing: "Add a photo of the receipt.",
  wrongType: "The receipt must be a photo.",
  tooBig: "That photo is too large (8 MB at most).",
};
const STAFF_RECEIPT = {
  accept: "image/jpeg,image/png,image/webp,application/pdf",
  maxMb: 4,
  missing: "Add the receipt.",
  wrongType: "The receipt must be a photo or a PDF.",
  tooBig: "That file is too big. Choose one under 4 MB.",
};

/**
 * One form, three uses (2026-12-07):
 * - `claim`: "I paid, pay me back". The receipt photo is required, because
 *   that is what the approver checks. On a phone the picker offers the camera.
 * - `staff`: the office files a claim for a staff member (15 Dec 2026): the
 *   same, plus who spent the money; the receipt may be a PDF, under 4 MB.
 * - `company`: the office paid. Money Out at once; the receipt is optional.
 */
function ExpenseFormModal({ open, mode, onClose, onSaved }) {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [receipt, setReceipt] = useState(null);
  const [receiptError, setReceiptError] = useState(null);
  const [options, setOptions] = useState({ customers: [], projects: [] });
  const [staff, setStaff] = useState([]);
  const [isSaving, setIsSaving] = useState(false);
  const customerId = Form.useWatch("customerId", form);
  const isForStaff = mode === "staff";
  const isClaim = mode === "claim" || isForStaff;
  const limits = isForStaff ? STAFF_RECEIPT : OWN_RECEIPT;

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldValue("date", dayjs());
    setReceipt(null);
    setReceiptError(null);
    if (isForStaff) {
      fetchUserDropdown()
        .then((response) => setStaff(response.data.data.filter((person) => person.role !== "customer")))
        .catch(() => setStaff([]));
    }
    getLinkOptions()
      .then((response) => setOptions(response.data.data))
      .catch(() => setOptions({ customers: [], projects: [] }));
  }, [open, form, isForStaff]);

  const preview = useMemo(() => (receipt ? URL.createObjectURL(receipt) : null), [receipt]);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const projects = options.projects.filter((project) => !customerId || String(project.customerId) === String(customerId));

  async function save() {
    let values;
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    if (isClaim && !receipt) {
      setReceiptError(limits.missing);
      return;
    }

    setIsSaving(true);
    try {
      const payload = { ...values, date: values.date.format("YYYY-MM-DD") };
      await (isClaim ? submitClaim(payload, receipt) : recordExpense(payload, receipt));
      message.success(isClaim ? "Claim sent for approval" : "Expense recorded");
      onSaved();
    } catch (error) {
      message.error(error.response?.data?.message || "Could not save. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Modal
      forceRender
      open={open}
      title={isForStaff ? "New claim" : isClaim ? "Claim an expense" : "Record a company expense"}
      onCancel={onClose}
      okText={isClaim ? "Send for approval" : "Save expense"}
      onOk={save}
      okButtonProps={{ loading: isSaving, size: "large" }}
      cancelButtonProps={{ size: "large" }}
    >
      <Form form={form} layout="vertical" className="[&_.ant-form-item]:!mb-4" initialValues={{ date: dayjs(), paymentMode: isClaim ? "cash" : "bank_transfer" }}>
        {isForStaff && (
          <Form.Item name="employeeId" label="Staff member" rules={[{ required: true, message: "Pick who spent the money." }]}>
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="Who spent the money"
              options={staff.map((person) => ({ value: person._id, label: person.name }))}
            />
          </Form.Item>
        )}
        <div className="grid grid-cols-1 gap-x-3 sm:grid-cols-2">
          <Form.Item name="date" label="Date" rules={[{ required: true, message: "Pick the date." }]}>
            <DatePicker
              className="w-full"
              format="DD MMM YYYY"
              allowClear={false}
              inputReadOnly
              disabledDate={(day) => day.isAfter(dayjs(), "day")}
            />
          </Form.Item>
          <Form.Item
            name="amount"
            label="Amount (₹)"
            rules={[
              { required: true, message: "Enter the amount." },
              { type: "number", min: 1, message: "Enter an amount of at least ₹1." },
            ]}
          >
            <InputNumber className="!w-full" min={0} max={10000000} precision={2} inputMode="decimal" placeholder="0" />
          </Form.Item>
          <Form.Item name="category" label="Category" rules={[{ required: true, message: "Pick a category." }]}>
            <Select options={EXPENSE_CATEGORIES} placeholder="Pick one" />
          </Form.Item>
          <Form.Item name="paymentMode" label="Paid by" rules={[{ required: true, message: "Pick how it was paid." }]}>
            <Select options={PAYMENT_MODES} />
          </Form.Item>
        </div>

        <Form.Item name="paidTo" label="Paid to" rules={[{ max: 200, message: "Too long." }]}>
          <Input placeholder="Shop, supplier or person" />
        </Form.Item>

        <div className="grid grid-cols-1 gap-x-3 sm:grid-cols-2">
          <Form.Item name="customerId" label="Customer (optional)">
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder={options.customers.length ? "None" : "No customers to pick"}
              options={options.customers.map((customer) => ({ value: customer._id, label: customer.name }))}
              onChange={() => form.setFieldValue("projectId", undefined)}
            />
          </Form.Item>
          <Form.Item name="projectId" label="Project (optional)">
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder={projects.length ? "None" : "No projects to pick"}
              options={projects.map((project) => ({ value: project._id, label: project.name }))}
            />
          </Form.Item>
        </div>

        <Form.Item name="notes" label="Notes" rules={[{ max: 1000, message: "1000 characters at most." }]}>
          <Input.TextArea rows={2} placeholder="What was it for?" />
        </Form.Item>

        <Form.Item
          label={isForStaff ? "Receipt (photo or PDF)" : isClaim ? "Receipt photo" : "Receipt photo (optional)"}
          required={isClaim}
          validateStatus={receiptError ? "error" : undefined}
          help={receiptError}
        >
          {receipt ? (
            <div className="flex items-center gap-3">
              {receipt.type === "application/pdf" ? (
                <span className="flex min-w-0 items-center gap-2 text-sm text-ink-700">
                  <FilePdfOutlined /> <span className="truncate">{receipt.name}</span>
                </span>
              ) : (
                <img src={preview} alt="Receipt" className="h-20 w-20 rounded-lg border border-ink-200 object-cover" />
              )}
              <Button icon={<DeleteOutlined />} onClick={() => setReceipt(null)}>
                Remove
              </Button>
            </div>
          ) : (
            <Upload
              accept={limits.accept}
              capture={isForStaff ? undefined : "environment"}
              showUploadList={false}
              beforeUpload={(file) => {
                if (!file.type.startsWith("image/") && !(isForStaff && file.type === "application/pdf")) {
                  setReceiptError(limits.wrongType);
                } else if (file.size > limits.maxMb * 1024 * 1024) {
                  setReceiptError(limits.tooBig);
                } else {
                  setReceipt(file);
                  setReceiptError(null);
                }
                return false;
              }}
            >
              <Button icon={isForStaff ? <UploadOutlined /> : <CameraOutlined />} size="large">
                {isForStaff ? "Upload receipt" : "Add receipt photo"}
              </Button>
            </Upload>
          )}
        </Form.Item>
      </Form>
    </Modal>
  );
}

export default ExpenseFormModal;
