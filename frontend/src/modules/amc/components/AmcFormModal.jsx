import { useEffect, useState } from "react";
import dayjs from "dayjs";
import { Modal, Form, InputNumber, DatePicker, Select } from "antd";
import { validatedValues } from "../../../utils/form.utils";
import { listCustomers } from "../../customer/api/customerApi";
import { listCleaningStaff } from "../api/amcApi";

/**
 * Add or edit an AMC (owner, 2026-12-11): customer, start and end dates,
 * amount, cleanings per year and the cleaning staff. On edit the customer is
 * fixed — an AMC never moves to another customer. Only what is on the form is
 * sent; the server sets nothing else.
 */
function AmcFormModal({ open, amc, onCancel, onSubmit, isSubmitting }) {
  const [form] = Form.useForm();
  const [customers, setCustomers] = useState([]);
  const [staff, setStaff] = useState([]);
  const isEdit = Boolean(amc);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    listCleaningStaff()
      .then((response) => !cancelled && setStaff(response.data.data))
      .catch(() => !cancelled && setStaff([]));
    if (!isEdit) {
      listCustomers({ status: "active" })
        .then((response) => !cancelled && setCustomers(response.data.data))
        .catch(() => !cancelled && setCustomers([]));
    }

    form.setFieldsValue(
      amc
        ? {
            startDate: dayjs(amc.startDate),
            renewalDate: dayjs(amc.renewalDate),
            amount: amc.amount ?? null,
            cleaningsPerYear: amc.cleaningsPerYear ?? null,
            cleaningStaffIds: (amc.cleaningStaffIds || []).map(String),
          }
        : { startDate: dayjs(), renewalDate: dayjs().add(1, "year"), cleaningStaffIds: [] }
    );

    return () => {
      cancelled = true;
    };
  }, [open, amc, isEdit, form]);

  async function handleOk() {
    const values = await validatedValues(form);
    if (!values) return;

    const payload = {
      // dayjs's own local-date format, never toISOString() (a day early at +5:30).
      startDate: values.startDate.format("YYYY-MM-DD"),
      renewalDate: values.renewalDate.format("YYYY-MM-DD"),
      amount: values.amount ?? null,
      cleaningsPerYear: values.cleaningsPerYear ?? null,
      cleaningStaffIds: values.cleaningStaffIds || [],
    };
    onSubmit(isEdit ? payload : { ...payload, flow: "existing_customer", customerId: values.customerId });
  }

  return (
    <Modal
      title={isEdit ? `Edit AMC — ${amc.customerName ?? "Customer"}` : "Add AMC"}
      open={open}
      onOk={handleOk}
      onCancel={onCancel}
      confirmLoading={isSubmitting}
      okText={isEdit ? "Save" : "Add AMC"}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        {!isEdit && (
          <Form.Item label="Customer" name="customerId" rules={[{ required: true, message: "Please choose the customer" }]}>
            <Select
              showSearch
              placeholder="Search a customer"
              optionFilterProp="label"
              options={customers.map((customer) => ({ value: customer._id, label: customer.companyName }))}
            />
          </Form.Item>
        )}

        <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
          <Form.Item label="Start date" name="startDate" rules={[{ required: true, message: "Start date is required" }]}>
            <DatePicker className="w-full" format="DD MMM YYYY" />
          </Form.Item>
          <Form.Item
            label="End date"
            name="renewalDate"
            dependencies={["startDate"]}
            rules={[
              { required: true, message: "End date is required" },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  const start = getFieldValue("startDate");
                  if (!value || !start || value.isAfter(start)) return Promise.resolve();
                  return Promise.reject(new Error("End date must be after the start date"));
                },
              }),
            ]}
          >
            <DatePicker className="w-full" format="DD MMM YYYY" />
          </Form.Item>
        </div>

        <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
          <Form.Item label="Amount (₹)" name="amount">
            <InputNumber min={0} className="w-full" placeholder="Optional" />
          </Form.Item>
          <Form.Item label="Cleanings per year" name="cleaningsPerYear">
            <InputNumber min={0} max={52} precision={0} className="w-full" placeholder="e.g. 4" />
          </Form.Item>
        </div>

        <Form.Item label="Cleaning staff" name="cleaningStaffIds" extra="Who does the panel cleaning for this AMC.">
          <Select
            mode="multiple"
            allowClear
            placeholder="Choose staff"
            optionFilterProp="label"
            options={staff.map((person) => ({ value: String(person._id), label: person.name }))}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export default AmcFormModal;
