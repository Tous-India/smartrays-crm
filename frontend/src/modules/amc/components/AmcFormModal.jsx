import { useEffect, useState } from "react";
import dayjs from "dayjs";
import { Modal, Form, InputNumber, DatePicker, Select } from "antd";
import { validatedValues } from "../../../utils/form.utils";
import { listCustomers } from "../../customer/api/customerApi";
import { listCleaningStaff } from "../api/amcApi";
import { toServicesFormValue, toServicesPayload } from "../constants/amcServices.constants";
import AmcServicesField from "./AmcServicesField";

/**
 * Add or edit an AMC (owner, 2026-12-11): customer, start and end dates,
 * amount, the AMC's staff and the services it includes, each with its own
 * visits per year (2026-12-15; an older AMC opens as panel cleaning). On edit the customer is
 * fixed — an AMC never moves to another customer. Only what is on the form is
 * sent; the server sets nothing else.
 */
function AmcFormModal({ open, amc, onCancel, onSubmit, isSubmitting }) {
  const [form] = Form.useForm();
  const [customers, setCustomers] = useState([]);
  const [staff, setStaff] = useState([]);
  const [servicesError, setServicesError] = useState(null);
  const isEdit = Boolean(amc);

  const staffOptions = staff.map((person) => ({ value: String(person._id), label: person.name }));
  // Someone who does a service but has since left still shows by name.
  const serviceStaffOptions = [
    ...staffOptions,
    ...(amc?.servicesIncluded || [])
      .filter((item, index, all) => item.staffId && all.findIndex((other) => other.staffId === item.staffId) === index)
      .filter((item) => !staffOptions.some((option) => option.value === String(item.staffId)))
      .map((item) => ({ value: String(item.staffId), label: item.staffName || "Former staff" })),
  ];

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

    // Start clean: the form keeps the last AMC's values otherwise.
    form.resetFields();
    form.setFieldsValue(
      amc
        ? {
            startDate: dayjs(amc.startDate),
            renewalDate: dayjs(amc.renewalDate),
            amount: amc.amount ?? null,
            cleaningStaffIds: (amc.cleaningStaffIds || []).map(String),
            services: toServicesFormValue(amc.servicesIncluded),
          }
        : {
            startDate: dayjs(),
            renewalDate: dayjs().add(1, "year"),
            cleaningStaffIds: [],
            services: toServicesFormValue([{ type: "panel_cleaning", visitsPerYear: 4 }]),
          }
    );

    return () => {
      cancelled = true;
    };
  }, [open, amc, isEdit, form]);

  async function handleOk() {
    const values = await validatedValues(form);
    if (!values) return;

    const servicesIncluded = toServicesPayload(values.services);
    setServicesError(servicesIncluded.length === 0 ? "Please choose at least one service" : null);
    if (servicesIncluded.length === 0) return;

    const payload = {
      // dayjs's own local-date format, never toISOString() (a day early at +5:30).
      startDate: values.startDate.format("YYYY-MM-DD"),
      renewalDate: values.renewalDate.format("YYYY-MM-DD"),
      amount: values.amount ?? null,
      cleaningStaffIds: values.cleaningStaffIds || [],
      servicesIncluded,
    };
    onSubmit(isEdit ? payload : { ...payload, flow: "existing_customer", customerId: values.customerId });
  }

  return (
    <Modal
      title={isEdit ? `Edit AMC — ${amc.customerName ?? "Customer"}` : "Add AMC"}
      open={open}
      onOk={handleOk}
      onCancel={onCancel}
      afterClose={() => setServicesError(null)}
      width={640}
      confirmLoading={isSubmitting}
      okText={isEdit ? "Save" : "Add AMC"}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        {!isEdit && (
          <Form.Item className="!mb-4" label="Customer" name="customerId" rules={[{ required: true, message: "Please choose the customer" }]}>
            <Select
              showSearch
              placeholder="Search a customer"
              optionFilterProp="label"
              options={customers.map((customer) => ({ value: customer._id, label: customer.companyName }))}
            />
          </Form.Item>
        )}

        <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
          <Form.Item className="!mb-4" label="Start date" name="startDate" rules={[{ required: true, message: "Start date is required" }]}>
            <DatePicker className="w-full" format="DD MMM YYYY" />
          </Form.Item>
          <Form.Item
            className="!mb-4"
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
          <Form.Item className="!mb-4" label="Amount (₹)" name="amount">
            <InputNumber min={0} style={{ width: "100%" }} placeholder="Optional" />
          </Form.Item>
          <Form.Item
            className="!mb-4"
            label="AMC staff"
            name="cleaningStaffIds"
            extra="They get every visit, unless a service below has its own person."
          >
            <Select mode="multiple" allowClear placeholder="Choose staff" optionFilterProp="label" options={staffOptions} />
          </Form.Item>
        </div>

        <AmcServicesField form={form} staffOptions={serviceStaffOptions} error={servicesError} />
      </Form>
    </Modal>
  );
}

export default AmcFormModal;
