import { useCallback, useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import { App, Button, DatePicker, Dropdown, Input, InputNumber, Modal, Select, Tag, Tooltip } from "antd";
import {
  CalendarOutlined,
  ClockCircleOutlined,
  DownOutlined,
  DownloadOutlined,
  EditOutlined,
  EnvironmentOutlined,
  MobileOutlined,
  MoreOutlined,
  PictureOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import FilterBar from "../../../components/ui/FilterBar";
import {
  adjustAttendance,
  decideEarly,
  decideLate,
  downloadAttendance,
  getAttendanceDay,
  getAttendanceSettings,
  markByAdmin,
  reviewSuspicion,
  saveAttendanceSettings,
  approveSundayCompOff,
} from "../api/attendanceApi";
import { triggerBlobDownload } from "../../../services/reportApi";
import confirmPhoneReset from "../confirmPhoneReset";
import { StatusDot, StatusTag } from "../../../components/ui/StatusTag";
import { EmptyState, ErrorState } from "../../../components/ui/SectionCard";
import { formatTime } from "../../../utils/date.utils";
import {
  DAY_STATE_LABELS,
  DAY_TABS,
  DEPARTMENT_LABELS,
  DEPARTMENT_OPTIONS,
  FLAG_LABELS,
  MARK_OPTIONS,
  WORK_TYPE_LABELS,
  countRows,
  rowMatchesTab,
} from "../attendanceRules.constants";

/**
 * The one-page daily attendance view (owner, 2026-12-11): count tabs on top
 * (Present, Late, Orange, Absent, On leave, Suspicious, Not checked in), then
 * one row per person — in/out, hours, colour, reason and the admin's buttons.
 * A row keeps at most three controls (owner, 15 Dec 2026): the photo, Review
 * (only while something waits for a decision) and ⋯ for the rest.
 * Readable on a phone: each row wraps into a card.
 */
/** How often the Today view refreshes itself while visible. */
export const REFRESH_MS = 60 * 1000;

function DailyAttendanceView({ isAdmin = true, onViewMonth }) {
  const { message, modal } = App.useApp();
  const [date, setDate] = useState(() => dayjs());
  const [department, setDepartment] = useState("");
  const [tab, setTab] = useState("all");
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [markFor, setMarkFor] = useState(null);
  const [fakeFor, setFakeFor] = useState(null);
  const [closeFor, setCloseFor] = useState(null);
  const [officeOpen, setOfficeOpen] = useState(false);
  const dateKey = date.format("YYYY-MM-DD");

  // `quiet`: a background refresh — no spinner, and a failed refresh keeps
  // the rows already shown instead of replacing them with an error.
  const load = useCallback(
    async ({ quiet = false } = {}) => {
      if (!quiet) {
        setIsLoading(true);
        setError(null);
      }

      try {
        const response = await getAttendanceDay(dateKey, department);
        setData(response.data.data);
        setError(null);
      } catch (loadError) {
        if (!quiet) {
          setError(loadError);
        }
      } finally {
        if (!quiet) {
          setIsLoading(false);
        }
      }
    },
    [dateKey, department]
  );

  useEffect(() => {
    load();
  }, [load]);

  // A new check-in shows within a minute (owner, 2026-12-11): while TODAY is
  // shown and the tab is visible, reload quietly every minute, and once more
  // when the admin comes back to the tab.
  const isToday = dateKey === dayjs().format("YYYY-MM-DD");
  useEffect(() => {
    if (!isToday) {
      return undefined;
    }

    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") {
        load({ quiet: true });
      }
    };
    const timer = setInterval(refreshIfVisible, REFRESH_MS);
    document.addEventListener("visibilitychange", refreshIfVisible);

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, [isToday, load]);

  const rows = useMemo(() => data?.rows || [], [data]);
  const counts = useMemo(() => countRows(rows), [rows]);
  const visibleRows = rows.filter((row) => rowMatchesTab(row, tab));

  async function act(recordId, action, success) {
    setBusyId(recordId);

    try {
      await action();
      message.success(success);
      await load();
    } catch (actionError) {
      message.error(actionError?.response?.data?.message || "Could not save — please try again.");
    } finally {
      setBusyId(null);
    }
  }

  async function download(scope, format) {
    try {
      const params = scope === "day" ? { scope, date: dateKey, format } : { scope, month: date.format("YYYY-MM"), format };
      const response = await downloadAttendance({ ...params, ...(department ? { department } : {}) });
      triggerBlobDownload(response.data, `attendance-${scope}-${params.date || params.month}${department ? `-${department}` : ""}.${format}`);
    } catch {
      message.error("Could not make the download — please try again.");
    }
  }

  const downloadItems = [
    { key: "day:xlsx", label: "This day — Excel" },
    { key: "day:pdf", label: "This day — PDF" },
    { key: "month:xlsx", label: "Whole month — Excel" },
    { key: "month:pdf", label: "Whole month — PDF" },
  ];

  return (
    <div className="flex flex-col gap-4" data-testid="daily-attendance">
      <FilterBar
        actions={
          <>
            {isAdmin && (
              <Button icon={<EnvironmentOutlined />} onClick={() => setOfficeOpen(true)}>
                Office location
              </Button>
            )}
            <Dropdown
              menu={{ items: downloadItems, onClick: ({ key }) => download(...key.split(":")) }}
              trigger={["click"]}
            >
              <Button icon={<DownloadOutlined />}>Download</Button>
            </Dropdown>
          </>
        }
      >
        <DatePicker
          value={date}
          onChange={(value) => value && setDate(value)}
          allowClear={false}
          format="DD MMM YYYY"
          disabledDate={(day) => day.isAfter(dayjs(), "day")}
          aria-label="Day"
        />
        <Select
          value={department}
          onChange={setDepartment}
          options={[{ value: "", label: "All departments" }, ...DEPARTMENT_OPTIONS]}
          style={{ minWidth: 170 }}
          aria-label="Department"
        />
      </FilterBar>

      <div className="-mx-1 -mb-1 flex gap-2 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Attendance counts">
        <CountTab label="Everyone" count={rows.length} active={tab === "all"} onClick={() => setTab("all")} testId="day-tab-all" />
        {DAY_TABS.map((item) => (
          <CountTab
            key={item.key}
            label={item.label}
            count={counts[item.key] || 0}
            tone={item.key}
            active={tab === item.key}
            onClick={() => setTab(item.key)}
            testId={`day-tab-${item.key}`}
          />
        ))}
      </div>

      {error ? (
        <ErrorState message="Couldn't load attendance for this day" onRetry={load} />
      ) : isLoading && !data ? (
        <div className="py-10 text-center text-ink-500">Loading…</div>
      ) : visibleRows.length === 0 ? (
        <EmptyState title="Nobody here" description="No one is in this group for the day." />
      ) : (
        <div className="divide-y divide-ink-200 overflow-hidden rounded-lg border border-ink-200 bg-white" data-testid="day-rows">
          {visibleRows.map((row) => (
            <DayRow
              key={row.employee._id}
              row={row}
              isAdmin={isAdmin}
              busy={busyId === row.record?._id}
              onLate={(decision) =>
                act(row.record._id, () => decideLate(row.record._id, decision), decision === "confirmed" ? "Counted as late" : "Late excused")
              }
              onEarly={(decision) =>
                act(row.record._id, () => decideEarly(row.record._id, decision), decision === "half_day" ? "Made a half day" : "Early check-out excused")
              }
              onGenuine={() => act(row.record._id, () => reviewSuspicion(row.record._id, "genuine", ""), "Marked genuine")}
              onFake={() => setFakeFor(row)}
              onMark={() => setMarkFor(row)}
              onCloseShift={() => setCloseFor(row)}
              onViewMonth={onViewMonth && (() => onViewMonth(row.employee._id, date))}
              onResetPhone={() => confirmPhoneReset({ modal, message, user: row.employee, onDone: () => load({ quiet: true }) })}
              onSunday={() => act(row.record._id, () => approveSundayCompOff(row.record._id), "Comp-off added")}
            />
          ))}
        </div>
      )}

      <MarkModal
        row={markFor}
        dateKey={dateKey}
        onClose={() => setMarkFor(null)}
        onSaved={async () => {
          setMarkFor(null);
          message.success("Attendance marked");
          await load();
        }}
      />
      <CloseShiftModal
        row={closeFor}
        dateKey={dateKey}
        onClose={() => setCloseFor(null)}
        onSaved={async () => {
          setCloseFor(null);
          message.success("Shift closed");
          await load();
        }}
      />
      <FakeModal
        row={fakeFor}
        onClose={() => setFakeFor(null)}
        onSaved={async () => {
          setFakeFor(null);
          message.success("Marked as fake");
          await load();
        }}
      />
      {isAdmin && <OfficeModal open={officeOpen} onClose={() => setOfficeOpen(false)} />}
    </div>
  );
}

const TAB_TONES = {
  present: "border-success-border text-success-fg",
  late: "border-danger-border text-danger-fg",
  orange: "border-warning-border text-warning-fg",
  absent: "border-danger-border text-danger-fg",
  on_leave: "border-accent-border text-accent-fg",
  suspicious: "border-danger-border text-danger-fg",
};

function CountTab({ label, count, active, onClick, tone, testId }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      data-testid={testId}
      className={`flex shrink-0 flex-col items-start rounded-lg border bg-white px-3 py-2 text-left transition ${
        active ? "border-brand-navy ring-2 ring-brand-navy/20" : `border-ink-200 ${count ? TAB_TONES[tone] || "" : ""}`
      }`}
    >
      <span className="text-xl font-semibold leading-none">{count}</span>
      <span className="mt-1 whitespace-nowrap text-xs text-ink-600">{label}</span>
    </button>
  );
}

/** The columns of every row, so they line up down the page: Name, Status, In, Out, Hrs, buttons. */
const ROW_COLUMNS = "xl:grid xl:grid-cols-[240px_130px_84px_96px_64px_minmax(0,1fr)] xl:content-center xl:gap-x-4 xl:gap-y-0";
// antd gives a Tag its own right margin; the rows space everything 8 px apart instead.
const CHIP = "!me-0";
// 32 px to tap on a phone.
const TAP = "max-md:!h-8 max-md:!min-w-8";
const LATE_DECISION = { confirmed: "confirmed", ignored: "excused" };

/**
 * One person, one compact line (owner, 15 Dec 2026; a card each before). Late
 * reasons and flags get their own line under the name: beside the buttons they
 * were squeezed to one word a line. Once the admin has decided something, only
 * the outcome stays on the row; what led to it moves into the tooltip.
 */
function DayRow({ row, isAdmin, busy, onLate, onEarly, onGenuine, onFake, onMark, onSunday, onCloseShift, onViewMonth, onResetPhone }) {
  const { employee, record, state, flags, hours } = row;
  const late = record?.late?.level && record.late.level !== "on_time" ? record.late : null;
  const early = record?.earlyCheckOut;
  const review = record?.suspicionReview;
  const lateWaiting = late && !late.decision;
  const earlyWaiting = early && !early.decision;
  const suspiciousWaiting = row.suspicious && !review;
  const sundayWaiting = row.sundayWorked && !row.compOffCredited && record?._id;
  const photo = record?.checkIn?.photoUrl;

  const item = (key, label, onClick, rest) => ({ key, label: <span data-testid={`${key}-${employee._id}`}>{label}</span>, onClick, ...rest });
  const group = (label, children) => ({ type: "group", key: label, label, children });
  // What waits for the admin's decision, grouped by what it is about.
  const reviewItems = [
    lateWaiting && group("Late check-in", [item("late-confirm", "Confirm late", () => onLate("confirmed"), { danger: true }), item("late-ignore", "Ignore late", () => onLate("ignored"))]),
    earlyWaiting && group("Early check-out", [item("early-half", "Half day", () => onEarly("half_day"), { danger: true }), item("early-ignore", "Ignore early", () => onEarly("ignored"))]),
    suspiciousWaiting && group("Flagged check-in", [item("suspicion-genuine", "Genuine", onGenuine), item("suspicion-fake", "Fake", onFake, { danger: true })]),
    sundayWaiting && group("Sunday work", [item("sunday-approve", "Approve comp-off", onSunday)]),
  ].filter(Boolean);
  const needsReview = isAdmin && reviewItems.length > 0;
  const moreItems = [
    // A forgotten check-out (audit, 2026-12-14): the admin closes the shift at
    // the time the person actually left.
    row.stillOpen && record?._id && item("close-shift", "Close shift", onCloseShift, { icon: <ClockCircleOutlined /> }),
    item("mark", "Mark attendance", onMark, { icon: <EditOutlined /> }),
    onViewMonth && item("view-month", "View month", onViewMonth, { icon: <CalendarOutlined /> }),
    item("reset-phone", employee.hasPhone ? "Reset phone" : "Reset phone (none registered)", onResetPhone, { icon: <MobileOutlined />, disabled: !employee.hasPhone }),
  ].filter(Boolean);

  const openFlags = flags.filter(
    (flag) =>
      review?.decision !== "genuine" &&
      !(flag.code === "late_no_reason" && late?.decision) &&
      !(flag.code === "early_checkout_no_reason" && early?.decision)
  );
  const lateOnChip = Boolean(late?.decision) && ["late", "orange"].includes(state);
  const details = [
    record?.adminMark && (
      <Tooltip key="mark" title={record.adminMark.note}>
        <Tag className={CHIP}>Marked by admin</Tag>
      </Tooltip>
    ),
    late && (
      <span key="late">
        <span className="text-ink-500">
          Late {late.minutesLate} min{late.decision && !lateOnChip ? ` (${LATE_DECISION[late.decision]})` : ""}
        </span>
        <Reason text={late.reason} waiting={lateWaiting} />
      </span>
    ),
    early && (
      <span key="early">
        <span className="text-ink-500">Left after {early.hours} h</span>
        <Reason text={early.reason} waiting={earlyWaiting} />
      </span>
    ),
    early?.decision && (
      <Tooltip key="early-decision" title={early.reason ? null : "No reason was given"}>
        <Tag className={CHIP}>{early.decision === "half_day" ? "Early · half day" : "Early · excused"}</Tag>
      </Tooltip>
    ),
    row.leave && <span key="leave">On leave{row.leave.reason ? `: ${row.leave.reason}` : ""}</span>,
    row.shortLeave && (
      <span key="short" data-testid={`short-leave-${employee._id}`}>
        <span className="text-ink-500">Short leave from {row.shortLeave.from} for {row.shortLeave.hours} h</span>
        {row.shortLeave.reason ? `: ${row.shortLeave.reason}` : ""}
      </span>
    ),
    row.sundayWorked && <span key="sunday">Worked on Sunday</span>,
    row.sundayWorked && row.compOffCredited && (
      <Tag key="compoff" color="green" className={CHIP}>
        Comp-off given
      </Tag>
    ),
    ...openFlags.map((flag, index) => (
      <Tooltip key={`${flag.code}-${index}`} title={flag.detail}>
        <Tag color={review ? "default" : "red"} icon={<WarningOutlined />} className={CHIP}>
          {FLAG_LABELS[flag.code] || flag.code}
        </Tag>
      </Tooltip>
    )),
    review && (
      <Tooltip key="review" title={<ReviewHistory flags={flags} note={review.note} />}>
        <Tag color={review.decision === "fake" ? "red" : "green"} className={CHIP}>
          {review.decision === "fake" ? "Admin: fake" : "Admin: genuine"}
        </Tag>
      </Tooltip>
    ),
  ].filter(Boolean);

  return (
    <div className={`flex flex-wrap items-center gap-x-2 gap-y-1 p-3 xl:min-h-14 xl:items-start xl:px-5 xl:py-3.5 ${ROW_COLUMNS}`} data-testid={`day-row-${employee._id}`}>
      <div className="min-w-0 flex-1 basis-1/2 xl:flex xl:items-baseline xl:gap-2">
        <div className="truncate text-sm font-medium leading-5 text-ink-900 xl:leading-6">{employee.name}</div>
        <div className="truncate text-xs leading-4 text-ink-500 xl:shrink-0">
          {[DEPARTMENT_LABELS[employee.department], WORK_TYPE_LABELS[employee.workType]].filter(Boolean).join(" · ") || "—"}
        </div>
      </div>

      <div className="flex items-center self-start xl:h-6">
        {lateOnChip ? (
          <Tooltip title={`Late ${late.minutesLate} min. ${late.reason || "No reason was given"}`}>
            <Tag color={late.decision === "confirmed" ? "red" : "default"} className={CHIP}>
              Late · {LATE_DECISION[late.decision]}
            </Tag>
          </Tooltip>
        ) : (
          <StatusTag domain="attendance" status={state} className={CHIP}>
            {DAY_STATE_LABELS[state] || state}
          </StatusTag>
        )}
      </div>

      <div className="grid shrink-0 grid-cols-[72px_76px_44px] items-center gap-x-2 whitespace-nowrap text-xs tabular-nums text-ink-700 xl:contents">
        <Time label="In">{record?.checkIn?.time ? formatTime(record.checkIn.time) : "—"}</Time>
        {row.stillOpen ? (
          <span className="flex items-center xl:h-6">
            <Tag color="blue" className={CHIP}>On shift</Tag>
          </span>
        ) : (
          <Time label="Out">{record?.checkOut?.time ? formatTime(record.checkOut.time) : "—"}</Time>
        )}
        <Time label="Hrs">{hours == null ? "—" : hours.toFixed(1)}</Time>
      </div>

      {details.length > 0 && (
        <div
          className={`${
            // On a phone the photo and ⋯ fit beside the times; Review goes below what it is about.
            needsReview ? "" : "order-last"
          } mt-1 flex min-w-0 basis-full flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-700 xl:order-none xl:col-span-5 xl:col-start-1 xl:row-start-2 xl:mt-3`}
          data-testid={`day-details-${employee._id}`}
        >
          {details}
        </div>
      )}

      <div className={`ml-auto flex shrink-0 justify-end gap-2 empty:hidden xl:col-start-6 xl:row-start-1 xl:mt-0 ${needsReview ? "mt-1" : ""}`}>
        {photo && (
          <Tooltip title="Check-in photo">
            <Button size="small" className={TAP} icon={<PictureOutlined />} href={photo} target="_blank" rel="noreferrer" aria-label={`Check-in photo of ${employee.name}`} />
          </Tooltip>
        )}
        {needsReview && (
          <Dropdown trigger={["click"]} placement="bottomRight" menu={{ items: reviewItems }}>
            <Button size="small" className={TAP} loading={busy} data-testid={`review-${employee._id}`} aria-label={`Review ${employee.name}: decision needed`}>
              <StatusDot domain="attendance" status="orange" />
              Review
              <DownOutlined className="text-[10px]" />
            </Button>
          </Dropdown>
        )}
        {isAdmin && (
          <Dropdown trigger={["click"]} placement="bottomRight" menu={{ items: moreItems }}>
            <Button size="small" className={TAP} icon={<MoreOutlined />} data-testid={`more-${employee._id}`} aria-label={`More for ${employee.name}`} />
          </Dropdown>
        )}
      </div>
    </div>
  );
}

/** One time of the day: never wraps, digits of equal width. */
function Time({ label, children }) {
  return (
    <span className="whitespace-nowrap tabular-nums xl:text-sm xl:leading-6 xl:text-ink-700">
      <span className="text-ink-500">{label} </span>
      {children}
    </span>
  );
}

/** The reason given; "no reason yet" only while it still waits for a decision. */
function Reason({ text, waiting }) {
  if (text) return <>: {text}</>;
  return waiting ? <>: <em className="text-danger-fg">no reason yet</em></> : null;
}

/** What the admin looked at before deciding, greyed: it is settled. */
function ReviewHistory({ flags, note }) {
  return (
    <div className="text-xs opacity-70">
      {flags.map((flag, index) => (
        <div key={`${flag.code}-${index}`}>
          {FLAG_LABELS[flag.code] || flag.code}
          {flag.detail ? `: ${flag.detail}` : ""}
        </div>
      ))}
      {note && <div>Note: {note}</div>}
    </div>
  );
}

function MarkModal({ row, dateKey, onClose, onSaved }) {
  const [status, setStatus] = useState("present");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    setStatus("present");
    setNote("");
    setProblem("");
  }, [row]);

  async function save() {
    if (!note.trim()) {
      setProblem("Write a note — it is shown as \"marked by admin\".");
      return;
    }

    setSaving(true);

    try {
      await markByAdmin({ employeeId: row.employee._id, date: dateKey, status, note: note.trim() });
      await onSaved();
    } catch (error) {
      setProblem(error?.response?.data?.message || "Could not save — please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={Boolean(row)}
      title={row ? `Mark ${row.employee.name} — ${dayjs(dateKey).format("DD MMM YYYY")}` : ""}
      onCancel={onClose}
      onOk={save}
      okText="Save mark"
      confirmLoading={saving}
      destroyOnHidden
    >
      <div className="flex flex-col gap-4">
        <Select value={status} onChange={setStatus} options={MARK_OPTIONS} aria-label="Mark as" />
        <Input.TextArea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Note (required) — for example: phoned in sick, forgot to check in"
          rows={3}
          maxLength={500}
          aria-label="Note"
        />
        <div className="text-xs text-ink-500">
          Absent deducts 1 day, Half day ½ day. Leave uses the month&apos;s free paid day if it is still unused.
        </div>
        {problem && <div className="text-sm text-danger-fg" role="alert">{problem}</div>}
      </div>
    </Modal>
  );
}

/**
 * Closes a shift someone forgot to check out of (audit, 2026-12-14), through
 * the admin correction the server already had (PATCH /attendance/:id): the
 * check-out is set to the time given, on the day shown, with a reason kept in
 * the record's history. Hours are worked out from it as for any correction.
 */
function CloseShiftModal({ row, dateKey, onClose, onSaved }) {
  const [time, setTime] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    setTime("");
    setReason("");
    setProblem("");
  }, [row]);

  async function save() {
    if (!/^\d{2}:\d{2}$/.test(time) || !reason.trim()) {
      setProblem("Give the time they left and a reason.");
      return;
    }

    // The time is India time on the day shown, and it must already have come.
    const checkOutTime = new Date(`${dateKey}T${time}:00+05:30`);

    if (checkOutTime.getTime() > Date.now()) {
      setProblem("That time has not come yet — give the time they actually left.");
      return;
    }

    setSaving(true);

    try {
      await adjustAttendance(row.record._id, { checkOut: { time: checkOutTime.toISOString() }, reason: reason.trim() });
      await onSaved();
    } catch (error) {
      setProblem(error?.response?.data?.message || "Could not save — please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={Boolean(row)}
      title={row ? `Close ${row.employee.name}'s shift — ${dayjs(dateKey).format("DD MMM YYYY")}` : ""}
      onCancel={onClose}
      onOk={save}
      okText="Close shift"
      confirmLoading={saving}
      destroyOnHidden
    >
      <div className="flex flex-col gap-4">
        <div className="text-sm text-ink-600">
          For a check-out that was forgotten. Checked in at {row?.record?.checkIn?.time ? formatTime(row.record.checkIn.time) : "—"}.
        </div>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-ink-600">Left at</span>
          <Input type="time" value={time} onChange={(event) => setTime(event.target.value)} aria-label="Left at" />
        </label>
        <Input.TextArea
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="Reason (required) — for example: forgot to check out, confirmed by phone"
          rows={2}
          maxLength={500}
          aria-label="Reason"
        />
        {problem && <div className="text-sm text-danger-fg" role="alert">{problem}</div>}
      </div>
    </Modal>
  );
}

function FakeModal({ row, onClose, onSaved }) {
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    setNote("");
    setProblem("");
  }, [row]);

  async function save() {
    if (!note.trim()) {
      setProblem("Write what was wrong.");
      return;
    }

    setSaving(true);

    try {
      await reviewSuspicion(row.record._id, "fake", note.trim());
      await onSaved();
    } catch (error) {
      setProblem(error?.response?.data?.message || "Could not save — please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={Boolean(row)}
      title={row ? `Fake check-in — ${row.employee.name}` : ""}
      onCancel={onClose}
      onOk={save}
      okText="Mark as fake"
      okButtonProps={{ danger: true }}
      confirmLoading={saving}
      destroyOnHidden
    >
      <div className="flex flex-col gap-4">
        <div className="text-sm text-ink-600">
          This records your decision only — no pay changes by itself. To deduct, use Mark (Absent or Half day).
        </div>
        <Input.TextArea value={note} onChange={(event) => setNote(event.target.value)} rows={3} maxLength={500} placeholder="What was wrong?" aria-label="Note" />
        {problem && <div className="text-sm text-danger-fg" role="alert">{problem}</div>}
      </div>
    </Modal>
  );
}

function OfficeModal({ open, onClose }) {
  const { message } = App.useApp();
  const [office, setOffice] = useState({ lat: null, lng: null, radiusMeters: 150, label: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    getAttendanceSettings()
      .then((response) => {
        const saved = response.data.data?.office;
        if (saved) setOffice(saved);
      })
      .catch(() => {});
  }, [open]);

  function useHere() {
    navigator.geolocation?.getCurrentPosition(
      (position) => setOffice((current) => ({ ...current, lat: position.coords.latitude, lng: position.coords.longitude })),
      () => message.error("Could not read this computer's location — type it in instead.")
    );
  }

  async function save() {
    setSaving(true);

    try {
      await saveAttendanceSettings({ office });
      message.success("Office location saved");
      onClose();
    } catch (error) {
      message.error(error?.response?.data?.message || "Could not save — please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} title="Office location" onCancel={onClose} onOk={save} okText="Save" confirmLoading={saving} destroyOnHidden>
      <div className="flex flex-col gap-4">
        <div className="text-sm text-ink-600">
          OFFICE staff who check in further than this from the office are flagged (never blocked).
        </div>
        <Input value={office.label} onChange={(event) => setOffice({ ...office, label: event.target.value })} placeholder="Name, e.g. Head office" aria-label="Office name" />
        <div className="flex flex-wrap gap-2">
          <InputNumber value={office.lat} onChange={(lat) => setOffice({ ...office, lat })} placeholder="Latitude" step={0.0001} style={{ width: 160 }} aria-label="Latitude" />
          <InputNumber value={office.lng} onChange={(lng) => setOffice({ ...office, lng })} placeholder="Longitude" step={0.0001} style={{ width: 160 }} aria-label="Longitude" />
          <Button onClick={useHere}>Use where I am</Button>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-ink-600">Allowed distance</span>
          <InputNumber value={office.radiusMeters} onChange={(radiusMeters) => setOffice({ ...office, radiusMeters })} min={25} max={5000} addonAfter="m" aria-label="Allowed distance in metres" />
        </div>
      </div>
    </Modal>
  );
}

export default DailyAttendanceView;
