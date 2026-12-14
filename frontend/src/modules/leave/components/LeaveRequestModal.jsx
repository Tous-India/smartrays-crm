import { useEffect } from "react";
import { Modal, Form, DatePicker, Select, Input, Checkbox, Button, Row, Col } from "antd";
import { TimeOfDayPicker } from "../../../components/DateTimePicker";
import {
  REQUESTABLE_LEAVE_TYPES,
  LEAVE_TYPE_LABELS,
  SHORT_LEAVE_HOURS,
  MAX_DAYS_WITHOUT_REASON,
} from "../constants/leave.constants";
import { choosesLeaveType } from "../leaveOutcome";
import useSessionStore from "../../../store/sessionStore";

const TYPE_OPTIONS = REQUESTABLE_LEAVE_TYPES.map((type) => ({ value: type, label: LEAVE_TYPE_LABELS[type] }));

/**
 * `POST /leave/request` — a self-service request, per §7.5 needing no
 * `leave.*` grant at all (same reasoning as Attendance check-in/out).
 * `unapproved_absence` is deliberately not offered here — it's an
 * admin-only retroactive action (`mark-unapproved-absence`), never
 * something an employee requests.
 *
 * Half Day (added later): a plain checkbox, not a separate "duration" field
 * — checking it force-syncs End Date to Start Date (a half day only ever
 * describes a single day, enforced server-side too, §7.5) and hides the End
 * Date field entirely rather than leaving it editable-but-ignored.
 */
function LeaveRequestModal({ open, onCancel, onSubmit, isSubmitting }) {
  const [form] = Form.useForm();
  // Employees and sales associates do not choose Paid/Unpaid (owner,
  // 2026-12-10): no Type field, no type sent; the server stores unpaid and
  // approval grants the month's free paid day when it is unused.
  const role = useSessionStore((state) => state.user?.role);
  const showType = choosesLeaveType(role);
  const isHalfDay = Form.useWatch("isHalfDay", form);
  const type = Form.useWatch("type", form);
  const startDate = Form.useWatch("startDate", form);
  const endDate = Form.useWatch("endDate", form);
  const isShort = showType && type === "short_leave";
  const isCompOff = showType && type === "comp_off";
  // A single day (short leave or half day) shows no End Date.
  const singleDay = isHalfDay || isShort;
  const days = !singleDay && startDate && endDate ? endDate.startOf("day").diff(startDate.startOf("day"), "day") + 1 : 0;
  const needsLongReason = days > MAX_DAYS_WITHOUT_REASON;

  // Every opening starts from a blank form. Cancel already reset it, but a
  // successful submit closes from the parent, and the next request then
  // opened with the previous dates and Half Day still filled in (2026-12-03).
  useEffect(() => {
    if (open) {
      form.resetFields();
    }
  }, [open, form]);

  function handleCancel() {
    form.resetFields();
    onCancel();
  }

  function handleHalfDayChange(event) {
    const checked = event.target.checked;
    form.setFieldValue("isHalfDay", checked);

    if (checked) {
      form.setFieldValue("endDate", form.getFieldValue("startDate"));
    }
  }

  function handleStartDateChange(value) {
    if (form.getFieldValue("isHalfDay")) {
      form.setFieldValue("endDate", value);
    }
  }

  async function handleFinish() {
    let values;

    try {
      values = await form.validateFields();
    } catch {
      // AntD's Form already renders the per-field errors inline — nothing
      // further to do here beyond not letting the rejection go unhandled.
      return;
    }

    const oneDay = values.isHalfDay || isShort;

    onSubmit({
      startDate: values.startDate.toISOString(),
      endDate: (oneDay ? values.startDate : values.endDate).toISOString(),
      ...(showType ? { type: values.type } : {}),
      reason: values.reason,
      isHalfDay: isShort || isCompOff ? false : Boolean(values.isHalfDay),
      ...(isShort ? { shortLeaveFrom: values.shortLeaveFrom.format("HH:mm"), shortLeaveHours: values.shortLeaveHours } : {}),
      ...(needsLongReason ? { longLeaveReason: values.longLeaveReason } : {}),
    });
  }

  return (
    <Modal
      title="Request Leave"
      open={open}
      onCancel={handleCancel}
      destroyOnHidden
      footer={[
        <Button key="cancel" onClick={handleCancel}>
          Cancel
        </Button>,
        <Button key="submit" type="primary" loading={isSubmitting} onClick={handleFinish}>
          Submit Request
        </Button>,
      ]}
    >
      <Form form={form} layout="vertical" initialValues={{ type: "paid", isHalfDay: false }}>
        {/*
          Two fields per row (2026-08-10), following the Add Contact form on
          Customer Detail — `Row gutter={16}` + `Col span={12}` — rather than
          inventing new spacing. `xs={24} sm={12}` collapses to one column below
          768px, which is AntD's `sm` breakpoint.

          Pairing: the two dates belong together, and half/full day sits beside
          paid/unpaid since both describe what KIND of leave this is. Reason is
          free text and keeps its own full-width row.

          Layout only — field names, rules and submitted payload are untouched.
        */}
        <Row gutter={16}>
          <Col xs={24} sm={12}>
            <Form.Item label="Start Date" name="startDate" rules={[{ required: true, message: "Start date is required" }]}>
              <DatePicker className="w-full" onChange={handleStartDateChange} />
            </Form.Item>
          </Col>
          {/* A half day is a single date, so End Date is not rendered at all —
              Start Date then takes the full row rather than leaving a gap where
              a field used to be. */}
          {!singleDay && (
            <Col xs={24} sm={12}>
              <Form.Item
                label="End Date"
                name="endDate"
                dependencies={["startDate"]}
                rules={[
                  { required: true, message: "End date is required" },
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      const start = getFieldValue("startDate");
                      if (!value || !start || !value.isBefore(start, "day")) {
                        return Promise.resolve();
                      }
                      return Promise.reject(new Error("End date can't be before the start date"));
                    },
                  }),
                ]}
              >
                <DatePicker className="w-full" />
              </Form.Item>
            </Col>
          )}
        </Row>

        <Row gutter={16}>
          {showType && (
            <Col xs={24} sm={12}>
              <Form.Item
                label="Type"
                name="type"
                dependencies={["startDate", "endDate", "isHalfDay"]}
                rules={[
                  { required: true },
                  // The server's rule (one paid day per request), asked here so
                  // the person can switch to Unpaid before sending (audit,
                  // 2026-12-14).
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      const start = getFieldValue("startDate");
                      const end = getFieldValue("endDate");
                      const spansDays =
                        value === "paid" && !getFieldValue("isHalfDay") && start && end && end.startOf("day").diff(start.startOf("day"), "day") >= 1;
                      return spansDays
                        ? Promise.reject(new Error("Paid leave is one day at a time — choose Unpaid for a longer leave."))
                        : Promise.resolve();
                    },
                  }),
                ]}
              >
                <Select options={TYPE_OPTIONS} />
              </Form.Item>
            </Col>
          )}
          {!isShort && !isCompOff && (
          <Col xs={24} sm={showType ? 12 : 24}>
            {/* Deliberately NO `label` here. Adding one re-computes the
                checkbox's accessible name from the label instead of its own
                text, so it stopped being findable as "Half Day" — a behaviour
                change, in a layout-only task. The top margin aligns it with
                the Select beside it on desktop and drops away below `sm`,
                where the fields stack anyway. */}
            <Form.Item name="isHalfDay" valuePropName="checked" className={showType ? "sm:!mt-[30px]" : ""}>
              <Checkbox onChange={handleHalfDayChange}>Half Day</Checkbox>
            </Form.Item>
          </Col>
          )}
        </Row>

        {isShort && (
          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item label="From" name="shortLeaveFrom" rules={[{ required: true, message: "Give the start time" }]}>
                <TimeOfDayPicker className="w-full" format="HH:mm" minuteStep={15} />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item label="Hours" name="shortLeaveHours" rules={[{ required: true, message: "Choose the hours" }]}>
                <Select options={SHORT_LEAVE_HOURS.map((hours) => ({ value: hours, label: `${hours} h` }))} />
              </Form.Item>
            </Col>
            <p className="mb-4 px-2 text-xs text-ink-600" data-testid="short-leave-note">
              Up to 2 hours, 2 short leaves a month, needs approval.
            </p>
          </Row>
        )}

        {isCompOff && (
          <p className="mb-4 rounded-lg bg-ink-50 px-3 py-2 text-sm text-ink-700" data-testid="comp-off-note">
            A comp-off is a paid day off you earned by working a Sunday. Comp-offs lapse on 31 March.
          </p>
        )}

        {needsLongReason && (
          <Form.Item
            label={`More than ${MAX_DAYS_WITHOUT_REASON} days — why?`}
            name="longLeaveReason"
            extra={
              <span data-testid="long-leave-note">
                Leave of more than {MAX_DAYS_WITHOUT_REASON} days at one time needs a written reason and the admin&apos;s approval.
              </span>
            }
            rules={[{ required: true, whitespace: true, min: 10, message: "Write the reason (at least 10 letters)" }]}
          >
            <Input.TextArea rows={2} maxLength={500} />
          </Form.Item>
        )}

        {!showType && (
          <p className="mb-4 rounded-lg bg-ink-50 px-3 py-2 text-sm text-ink-700" data-testid="leave-paid-note">
            You don't choose paid or unpaid. If you haven't used this month's free paid day, one day becomes paid when
            your leave is approved.
          </p>
        )}

        <Form.Item
          label="Reason"
          name="reason"
          rules={[{ required: true, whitespace: true, message: "A reason is required" }]}
        >
          <Input.TextArea rows={3} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export default LeaveRequestModal;
