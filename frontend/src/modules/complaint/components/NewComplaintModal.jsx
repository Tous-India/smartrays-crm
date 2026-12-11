import { useEffect, useRef, useState } from "react";
import { Modal, Form, Input, Select, Radio } from "antd";
import { validatedValues } from "../../../utils/form.utils";
import { searchComplaintCustomers } from "../api/complaintApi";
import { CALLBACK_TIMES, COMPLAINT_SOURCES } from "../constants/complaint.constants";

/**
 * "New complaint" (owner, 2026-12-11) — for an admin or the Service
 * department. The SOURCE says how the complaint reached us. Choose an
 * existing customer, or type who it is. It lands in the list as "Not
 * assigned", exactly like one from the public form.
 */
function NewComplaintModal({ open, onCancel, onSubmit, isSubmitting }) {
  const [form] = Form.useForm();
  const [customerOptions, setCustomerOptions] = useState([]);
  const searchTimer = useRef(null);
  const customerId = Form.useWatch("customerId", form);

  useEffect(() => () => clearTimeout(searchTimer.current), []);

  function handleSearch(text) {
    clearTimeout(searchTimer.current);
    if (!text || text.trim().length < 2) return;
    searchTimer.current = setTimeout(async () => {
      try {
        const response = await searchComplaintCustomers(text.trim());
        setCustomerOptions(response.data.data.map((customer) => ({ value: customer._id, label: customer.companyName })));
      } catch {
        setCustomerOptions([]);
      }
    }, 300);
  }

  async function handleOk() {
    const values = await validatedValues(form);
    if (!values) return;
    onSubmit({
      complaintSource: values.complaintSource,
      customerId: values.customerId || undefined,
      contactName: values.contactName?.trim() || "",
      contactPhone: values.contactPhone?.trim() || "",
      companyName: values.customerId ? "" : values.companyName?.trim() || "",
      address: values.address?.trim() || "",
      description: values.description.trim(),
      callbackTime: values.callbackTime || null,
    });
  }

  return (
    <Modal
      title="New complaint"
      open={open}
      onOk={handleOk}
      onCancel={onCancel}
      okText="Add complaint"
      confirmLoading={isSubmitting}
      destroyOnHidden
      width={600}
    >
      <Form form={form} layout="vertical" preserve={false}>
        <Form.Item label="Source" name="complaintSource" rules={[{ required: true, message: "Please choose how the complaint came in" }]}>
          <Radio.Group optionType="button" options={COMPLAINT_SOURCES} />
        </Form.Item>

        <Form.Item label="Customer" name="customerId" extra="Search by name. Leave empty if they are not a customer yet.">
          <Select
            showSearch
            allowClear
            placeholder="Type at least 2 letters"
            filterOption={false}
            onSearch={handleSearch}
            options={customerOptions}
            notFoundContent={null}
          />
        </Form.Item>

        {!customerId && (
          <Form.Item
            label="Company or household name"
            name="companyName"
            dependencies={["contactName"]}
            rules={[
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (value?.trim() || getFieldValue("contactName")?.trim()) return Promise.resolve();
                  return Promise.reject(new Error("Please choose the customer, or type a name"));
                },
              }),
            ]}
          >
            <Input maxLength={120} />
          </Form.Item>
        )}

        <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
          <Form.Item label="Contact name" name="contactName">
            <Input maxLength={120} />
          </Form.Item>
          <Form.Item label="Phone" name="contactPhone">
            <Input maxLength={20} inputMode="tel" />
          </Form.Item>
        </div>

        <Form.Item label="Address" name="address" extra={customerId ? "Leave empty to use the customer's site address." : null}>
          <Input.TextArea rows={2} maxLength={500} />
        </Form.Item>

        <Form.Item
          label="Problem"
          name="description"
          rules={[
            { required: true, message: "Please describe the problem" },
            { min: 5, message: "Please describe the problem" },
          ]}
        >
          <Input.TextArea rows={3} maxLength={2000} />
        </Form.Item>

        <Form.Item label="Best time to call back" name="callbackTime" className="!mb-0">
          <Select allowClear placeholder="Optional" options={CALLBACK_TIMES.map((time) => ({ value: time.value, label: time.label }))} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export default NewComplaintModal;
