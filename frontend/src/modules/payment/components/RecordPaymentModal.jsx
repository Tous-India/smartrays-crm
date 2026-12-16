import { useEffect, useRef, useState } from "react";
import { App, Modal, Form, Select, InputNumber, Input, Typography, Row, Col } from "antd";
import dayjs from "dayjs";
import DateTimePicker from "../../../components/DateTimePicker";
import { listCustomers, listContacts } from "../../customer/api/customerApi";
import { listProjects } from "../../project/api/projectApi";
import { PAYMENT_MODES, formatAmount } from "../../expense/constants/expense.constants";
import useSessionStore from "../../../store/sessionStore";
import { paymentErrorMessage } from "../utils/paymentRequest";
import { ProofInput } from "./PaymentProof";

const SEARCH_DEBOUNCE_MS = 300;

/**
 * Record Payment — the ONE form behind both entry points (§7.70). Whether it
 * opens from the Payments page or from a customer's own page, it submits the
 * same `POST /payments`, so a payment recorded in either place is one record
 * that shows in both.
 *
 * TWO MODES for the customer field:
 *
 * - SEARCH (Payments page, no `fixedCustomer`): a debounced search-as-you-type
 *   `Select` against `GET /customers?search=`. Its options exist only once
 *   the user has typed something.
 * - FIXED (customer page, `fixedCustomer` given): the customer is rendered as
 *   a plain label, never as the search `Select` with a pre-set value. That
 *   `Select`'s options are empty until a search is typed, so a pre-set
 *   `customerId` can never match an option — the guaranteed version of the
 *   blank-value bug already seen once on Collected By. The customer is fixed
 *   here because the page it opened from IS that customer.
 *
 * CONTACT is optional — who the money was collected from. In fixed mode the
 * options are the customer page's already-loaded contacts; in search mode
 * they are fetched once a customer is picked. A customer with no contacts
 * shows an empty picker and is still recordable.
 *
 * COLLECTED BY defaults to the person recording, but the value is set ONLY
 * AFTER `users` has resolved and only if they are in it. Setting a `Select`'s
 * value before its options exist gives a control with a value and no label —
 * the exact bug from the reverted first attempt, and the same failure the
 * fixed-customer mode above exists to avoid.
 *
 * PROJECT is optional (owner, 15 Dec 2026): the picked customer's projects,
 * with what is pending on each. The server refuses more than that.
 *
 * LAYOUT: pairs of what belongs together, 16px between the rows; on a phone
 * everything stacks. A refused save keeps the form and says why.
 */

/** The two-column rows: side by side from `sm`, stacked below it. */
const HALF = { xs: 24, md: 12 };

function RecordPaymentModal({ open, onCancel, onSubmit, isSubmitting, users, fixedCustomer, fixedCustomerContacts }) {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const currentUser = useSessionStore((state) => state.user);
  const [customerOptions, setCustomerOptions] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [contacts, setContacts] = useState([]);
  const [isLoadingContacts, setIsLoadingContacts] = useState(false);
  const [projects, setProjects] = useState([]);
  const debounceRef = useRef(null);
  // The customer picked last: a slower answer for an earlier one is dropped.
  const customerRef = useRef(null);
  const fixedCustomerId = fixedCustomer?._id;

  const isFixed = Boolean(fixedCustomer);
  const contactSource = isFixed ? fixedCustomerContacts || [] : contacts;

  // Every opening starts clean: the values outlive the closed modal, and a save
  // closes it from the page without Cancel's reset (client bug, 16 Dec 2026).
  useEffect(() => {
    if (open) {
      resetAll();
      // Now, not the moment the form was last on screen.
      form.setFieldValue("date", dayjs());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open || users.length === 0 || form.getFieldValue("collectedBy")) {
      return;
    }

    const me = users.find((user) => user._id === currentUser?._id);

    if (me) {
      form.setFieldValue("collectedBy", me._id);
    }
  }, [open, users, currentUser, form]);

  async function loadProjects(customerId) {
    customerRef.current = customerId;
    // Someone who may not see projects records the payment without one.
    const found = await listProjects({ customerId }).then(
      (response) => response.data.data,
      () => []
    );
    if (customerRef.current === customerId) setProjects(found);
  }

  useEffect(() => {
    if (open && fixedCustomerId) loadProjects(fixedCustomerId);
  }, [open, fixedCustomerId]);

  function handleCustomerSearch(value) {
    clearTimeout(debounceRef.current);

    if (!value || !value.trim()) {
      setCustomerOptions([]);
      return;
    }

    debounceRef.current = setTimeout(async () => {
      setIsSearching(true);
      try {
        const response = await listCustomers({ search: value });
        setCustomerOptions(
          response.data.data.map((customer) => ({ value: customer._id, label: customer.companyName }))
        );
      } finally {
        setIsSearching(false);
      }
    }, SEARCH_DEBOUNCE_MS);
  }

  // Search mode only: a new customer means a new contact list, and whatever
  // contact was picked belonged to the previous customer.
  async function handleCustomerChange(customerId) {
    form.setFieldsValue({ contactId: undefined, projectId: undefined });
    setContacts([]);
    setProjects([]);
    customerRef.current = customerId;

    if (!customerId) {
      return;
    }

    loadProjects(customerId);
    setIsLoadingContacts(true);
    try {
      const response = await listContacts(customerId);
      if (customerRef.current === customerId) setContacts(response.data.data);
    } catch {
      // The contact is optional: the payment can be recorded without one.
    } finally {
      setIsLoadingContacts(false);
    }
  }

  function resetAll() {
    form.resetFields();
    setCustomerOptions([]);
    setContacts([]);
    setProjects([]);
    customerRef.current = null;
  }

  async function handleOk() {
    let values;

    try {
      values = await form.validateFields();
    } catch {
      // AntD's Form already renders the per-field errors inline.
      return;
    }

    try {
      await onSubmit({
        customerId: isFixed ? fixedCustomer._id : values.customerId,
        projectId: values.projectId,
        contactId: values.contactId || null,
        amount: values.amount,
        date: values.date.toISOString(),
        paymentMode: values.paymentMode,
        referenceNo: values.referenceNo?.trim() || undefined,
        notes: values.notes,
        collectedBy: values.collectedBy,
        proof: values.proof,
      });
    } catch (error) {
      message.error(paymentErrorMessage(error, values.proof));
      return;
    }

    resetAll();
  }

  function handleCancel() {
    resetAll();
    onCancel();
  }

  const userOptions = users.map((user) => ({ value: user._id, label: user.name }));
  const contactOptions = contactSource.map((contact) => ({ value: contact._id, label: contact.name }));

  const projectOptions = projects.map((project) => ({
    value: project._id,
    label: project.baseAmount != null && project.money ? `${project.name} (${formatAmount(project.money.pending)} pending)` : project.name,
  }));
  const pickedCustomer = Form.useWatch("customerId", form);
  const customerField = isFixed ? (
    <Form.Item label="Customer">
      <Typography.Text strong data-testid="fixed-customer">
        {fixedCustomer.companyName}
      </Typography.Text>
    </Form.Item>
  ) : (
    <Form.Item label="Customer" name="customerId" rules={[{ required: true, message: "Select a customer" }]}>
      <Select
        showSearch
        filterOption={false}
        onSearch={handleCustomerSearch}
        onChange={handleCustomerChange}
        loading={isSearching}
        options={customerOptions}
        placeholder="Search customer by company name…"
        notFoundContent={isSearching ? "Searching…" : "Type to search"}
      />
    </Form.Item>
  );

  return (
    <Modal
      title="Record payment"
      open={open}
      onOk={handleOk}
      onCancel={handleCancel}
      confirmLoading={isSubmitting}
      okText="Save"
      destroyOnHidden
      // `Row gutter` applies -8px horizontal margins, which Chrome counts as
      // 8px of scrollable overflow inside the padded modal body (the same
      // artifact UserFormModal clips); the reduced top/bottom padding is the
      // same pairing the other compact modals use.
      styles={{ body: { overflowX: "hidden", paddingTop: 8, paddingBottom: 0 } }}
    >
      <Form form={form} layout="vertical" className="[&_.ant-form-item]:!mb-4" initialValues={{ date: dayjs() }}>
        <Row gutter={16}>
          <Col {...HALF}>{customerField}</Col>
          <Col {...HALF}>
            <Form.Item label="Project (optional)" name="projectId">
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                options={projectOptions}
                placeholder="Which project is it for?"
                notFoundContent={isFixed || pickedCustomer ? "This customer has no projects" : "Pick the customer first"}
              />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          <Col {...HALF}>
            <Form.Item label="Amount" name="amount" rules={[{ required: true, message: "Amount is required" }]}>
              <InputNumber min={0} style={{ width: "100%" }} prefix="₹" />
            </Form.Item>
          </Col>
          <Col {...HALF}>
            <Form.Item label="Date" name="date" rules={[{ required: true, message: "Date is required" }]}>
              {/* Hours:minutes only, a visible OK, no "Now", and a picked
                  value is kept even without OK — see DateTimePicker. */}
              <DateTimePicker style={{ width: "100%" }} />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          <Col {...HALF}>
            <Form.Item label="Payment method" name="paymentMode" rules={[{ required: true, message: "Pick how it was paid" }]}>
              <Select options={PAYMENT_MODES} placeholder="Cash, UPI…" />
            </Form.Item>
          </Col>
          <Col {...HALF}>
            <Form.Item label="Reference no." name="referenceNo">
              <Input maxLength={100} placeholder="UTR or cheque no. (optional)" />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          <Col {...HALF}>
            <Form.Item label="Contact" name="contactId">
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                loading={isLoadingContacts}
                options={contactOptions}
                placeholder={contactOptions.length === 0 ? "No contacts (optional)" : "Who paid? (optional)"}
                notFoundContent={isLoadingContacts ? "Loading…" : "No contacts"}
              />
            </Form.Item>
          </Col>
          <Col {...HALF}>
            <Form.Item label="Collected By" name="collectedBy">
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                options={userOptions}
                placeholder="Who collected it? (optional)"
              />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item label="Upload proof (optional)" name="proof">
          <ProofInput />
        </Form.Item>

        <Form.Item label="Notes" name="notes">
          <Input.TextArea rows={2} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export default RecordPaymentModal;
