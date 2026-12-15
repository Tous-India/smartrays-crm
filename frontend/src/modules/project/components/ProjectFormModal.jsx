import { useEffect, useState } from "react";
import dayjs from "dayjs";
import { App, DatePicker, Form, Input, InputNumber, Modal, Radio, Select } from "antd";
import useUserDirectory from "../../../hooks/useUserDirectory";
import useCustomerDirectory from "../../payment/hooks/useCustomerDirectory";
import { formatAmount } from "../../expense/constants/expense.constants";
import { createProject, updateProject } from "../api/projectApi";
import { DEFAULT_SPLIT, PROJECT_STATUS_LABELS, gstBreakup } from "../projectMoney";

/**
 * New / edit project (owner, Part 3, 2026-12-11). Customer, site, system
 * size, sales person, project manager, status, base amount (before GST), GST
 * (one rate, or split — default 70% at 5% + 30% at 18%, every number
 * editable) with the breakup shown live, and the date the pending money is due.
 */
function ProjectFormModal({ open, project = null, onClose, onSaved }) {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const { users } = useUserDirectory();
  const { customers } = useCustomerDirectory();
  const isEdit = Boolean(project);

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    if (project) {
      form.setFieldsValue({
        name: project.name,
        site: project.site,
        systemSizeKw: project.systemSizeKw,
        salesPersonId: project.salesPersonId?._id || project.salesPersonId || undefined,
        projectManagerId: project.projectManagerId?._id || project.projectManagerId,
        status: project.status,
        baseAmount: project.baseAmount,
        gst: project.gst || DEFAULT_SPLIT,
        pendingDueDate: project.pendingDueDate ? dayjs(project.pendingDueDate) : null,
        notes: project.notes,
      });
    } else {
      form.setFieldsValue({ status: "active", gst: { ...DEFAULT_SPLIT, rate: 18 } });
    }
  }, [open, project, form]);

  const baseAmount = Form.useWatch("baseAmount", form);
  const gst = Form.useWatch("gst", form);
  const preview = gstBreakup(baseAmount, gst);
  const staff = users.filter((user) => user.role !== "customer").map((user) => ({ value: user._id, label: user.name }));

  async function handleSave() {
    let values;
    try {
      values = await form.validateFields();
    } catch {
      return; // The fields say what is missing.
    }

    const gstValue =
      values.gst.mode === "single"
        ? { mode: "single", rate: values.gst.rate }
        : { mode: "split", splitLowPercent: values.gst.splitLowPercent, lowRate: values.gst.lowRate, highRate: values.gst.highRate };
    const payload = {
      ...values,
      gst: gstValue,
      salesPersonId: values.salesPersonId || null,
      pendingDueDate: values.pendingDueDate ? values.pendingDueDate.format("YYYY-MM-DD") : null,
    };
    if (isEdit) delete payload.customerId;

    setSaving(true);
    try {
      const response = isEdit ? await updateProject(project._id, payload) : await createProject(payload);
      message.success(isEdit ? "Project saved" : "Project added");
      onSaved?.(response.data.data);
    } catch (error) {
      message.error(error?.response?.data?.message || "Couldn't save the project");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      title={isEdit ? "Edit project" : "New project"}
      okText={isEdit ? "Save" : "Add project"}
      onOk={handleSave}
      confirmLoading={saving}
      onCancel={onClose}
      destroyOnHidden
      width={640}
    >
      <Form form={form} layout="vertical" requiredMark="optional" data-testid="project-form">
        {!isEdit && (
          <Form.Item name="customerId" label="Customer" rules={[{ required: true, message: "Pick the customer" }]}>
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="Pick a customer"
              options={customers.map((customer) => ({ value: customer._id, label: customer.companyName }))}
            />
          </Form.Item>
        )}
        <Form.Item name="name" label="Project name" rules={[{ required: true, message: "Give the project a name" }]}>
          <Input placeholder="e.g. 10 kW rooftop" />
        </Form.Item>
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Form.Item name="site" label="Site">
            <Input placeholder="Village / address" />
          </Form.Item>
          <Form.Item name="systemSizeKw" label="System size (kW)">
            <InputNumber min={0} className="w-full" />
          </Form.Item>
          <Form.Item name="salesPersonId" label="Sales person">
            <Select allowClear showSearch optionFilterProp="label" options={staff} placeholder="Who sold it" />
          </Form.Item>
          <Form.Item name="projectManagerId" label="Project manager" rules={[{ required: true, message: "Pick the project manager" }]}>
            <Select showSearch optionFilterProp="label" options={staff} placeholder="Who runs it" />
          </Form.Item>
          <Form.Item name="status" label="Status">
            <Select options={Object.entries(PROJECT_STATUS_LABELS).map(([value, label]) => ({ value, label }))} />
          </Form.Item>
          <Form.Item name="baseAmount" label="Base amount (before GST), ₹" rules={[{ required: true, message: "Enter the base amount" }]}>
            <InputNumber min={0} className="w-full" data-testid="project-base-amount" />
          </Form.Item>
        </div>

        <Form.Item name={["gst", "mode"]} label="GST">
          <Radio.Group
            optionType="button"
            options={[
              { value: "split", label: "Split (two rates)" },
              { value: "single", label: "One rate" },
            ]}
          />
        </Form.Item>
        {gst?.mode === "single" ? (
          <Form.Item name={["gst", "rate"]} label="GST rate %" rules={[{ required: true, message: "Enter the rate" }]}>
            <Select
              options={[5, 12, 18, 28].map((rate) => ({ value: rate, label: `${rate}%` }))}
              showSearch
              placeholder="5, 18 or other"
              className="max-w-40"
            />
          </Form.Item>
        ) : (
          <div className="grid grid-cols-3 gap-x-3">
            <Form.Item name={["gst", "splitLowPercent"]} label="Share at low rate %">
              <InputNumber min={0} max={100} className="w-full" />
            </Form.Item>
            <Form.Item name={["gst", "lowRate"]} label="Low rate %">
              <InputNumber min={0} max={100} className="w-full" />
            </Form.Item>
            <Form.Item name={["gst", "highRate"]} label="High rate %">
              <InputNumber min={0} max={100} className="w-full" />
            </Form.Item>
          </div>
        )}
        <div className="mb-4 rounded-md bg-ink-50 p-3 text-sm" data-testid="gst-preview">
          {preview.lines.map((line) => (
            <div key={line.label} className="flex justify-between">
              <span className="text-ink-600">
                {line.label} on {formatAmount(line.base)}
              </span>
              <span>{formatAmount(line.tax)}</span>
            </div>
          ))}
          <div className="mt-1 flex justify-between border-t border-ink-200 pt-1 font-semibold">
            <span>Total with GST</span>
            <span>{formatAmount(preview.total)}</span>
          </div>
        </div>

        <div className="grid gap-x-4 sm:grid-cols-2">
          <Form.Item name="pendingDueDate" label="Pending money due on" extra="A reminder goes out on or after this date.">
            <DatePicker className="w-full" format="DD MMM YYYY" />
          </Form.Item>
          <Form.Item name="notes" label="Notes">
            <Input.TextArea rows={1} autoSize />
          </Form.Item>
        </div>
      </Form>
    </Modal>
  );
}

export default ProjectFormModal;
