import { useState } from "react";
import { Alert, Form, Input, Modal, Select } from "antd";
import { validatedValues } from "../../../utils/form.utils";
import { addDepartment, addDesignation } from "../api/orgOptionsApi";
import { ROLE_PICKER_LABELS } from "../constants/user.constants";

const SUGGESTABLE_ROLES = ["admin", "manager", "employee", "sales_associate", "accountant"];

const COPY = {
  designation: { title: "Add designation", label: "Designation name", placeholder: "e.g. Site Supervisor" },
  department: { title: "Add department", label: "Department name", placeholder: "e.g. Human Resources" },
};

/**
 * Admin only (owner, 2026-12-14): adds a designation or a department to the
 * built-in list. A refusal (duplicate, empty) is shown under the name, any
 * other failure at the top — never a silent OK.
 */
function AddOrgOptionModal({ open, kind, onCancel, onAdded }) {
  const [form] = Form.useForm();
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState(null);
  const copy = COPY[kind] || COPY.designation;

  async function handleOk() {
    const values = await validatedValues(form);
    if (!values) return;

    setIsSaving(true);
    setFormError(null);
    try {
      const payload =
        kind === "department"
          ? { name: values.name }
          : { name: values.name, ...(values.suggestedRole ? { suggestedRole: values.suggestedRole } : {}) };
      const response = await (kind === "department" ? addDepartment(payload) : addDesignation(payload));
      form.resetFields();
      onAdded?.(response.data.data);
    } catch (error) {
      const text = error?.response?.data?.message || "Could not add it. Please try again.";
      const field = error?.response?.data?.errors?.[0]?.field;
      if (field === "name" || field === "suggestedRole") {
        form.setFields([{ name: field, errors: [text] }]);
      } else {
        setFormError(text);
      }
    } finally {
      setIsSaving(false);
    }
  }

  function handleCancel() {
    form.resetFields();
    setFormError(null);
    onCancel?.();
  }

  return (
    <Modal title={copy.title} open={open} onOk={handleOk} onCancel={handleCancel} confirmLoading={isSaving} okText="Add" destroyOnHidden>
      {formError && <Alert type="error" showIcon message={formError} className="mb-3" role="alert" />}
      {/* Its own form name, so its field ids never clash with the user form's "name". */}
      <Form form={form} layout="vertical" name={`add-${kind}`}>
        <Form.Item label={copy.label} name="name" rules={[{ required: true, whitespace: true, message: "A name is required" }]}>
          <Input placeholder={copy.placeholder} maxLength={60} />
        </Form.Item>
        {kind === "designation" && (
          <Form.Item
            label="Suggested role"
            name="suggestedRole"
            extra="Picking this designation on the user form will suggest this role. Optional."
          >
            <Select
              allowClear
              placeholder="No suggestion"
              options={SUGGESTABLE_ROLES.map((role) => ({ value: role, label: ROLE_PICKER_LABELS[role] }))}
            />
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
}

export default AddOrgOptionModal;
