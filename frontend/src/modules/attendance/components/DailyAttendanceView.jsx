import { useCallback, useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import { App, Button, DatePicker, Dropdown, Input, InputNumber, Modal, Select, Tag, Tooltip } from "antd";
import {
  CheckOutlined,
  CloseOutlined,
  DownloadOutlined,
  EditOutlined,
  EnvironmentOutlined,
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
import { StatusTag } from "../../../components/ui/StatusTag";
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
 * Every decision is a single tap; the ones that need words ask for them.
 * Readable on a phone: each row wraps into a card.
 */
/** How often the Today view refreshes itself while visible. */
export const REFRESH_MS = 60 * 1000;

function DailyAttendanceView({ isAdmin = true }) {
  const { message } = App.useApp();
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

      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Attendance counts">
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

/**
 * One person, one compact line (owner, 15 Dec 2026; a card each before). Late
 * reasons and flags get their own line under it: beside the buttons they were
 * squeezed to one word a line.
 */
function DayRow({ row, isAdmin, busy, onLate, onEarly, onGenuine, onFake, onMark, onSunday, onCloseShift }) {
  const { employee, record, state, flags, hours } = row;
  const late = record?.late;
  const early = record?.earlyCheckOut;
  const lateWaiting = late && late.level !== "on_time" && !late.decision;
  const earlyWaiting = early && !early.decision;
  const suspiciousWaiting = row.suspicious && !record?.suspicionReview;
  const photo = record?.checkIn?.photoUrl;

  return (
    <div
      className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5"
      data-testid={`day-row-${employee._id}`}
    >
      <div className="min-w-0 flex-1 basis-1/2 md:flex md:w-72 md:flex-none md:basis-auto md:items-baseline md:gap-2">
        <div className="truncate text-sm font-medium leading-5 text-ink-900">{employee.name}</div>
        <div className="truncate text-xs leading-4 text-ink-500 md:shrink-0">
          {[DEPARTMENT_LABELS[employee.department], WORK_TYPE_LABELS[employee.workType]].filter(Boolean).join(" · ") || "—"}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1 md:w-36 md:shrink-0">
        <StatusTag domain="attendance" status={state}>
          {DAY_STATE_LABELS[state] || state}
        </StatusTag>
        {record?.adminMark && (
          <Tooltip title={record.adminMark.note}>
            <Tag>Marked by admin</Tag>
          </Tooltip>
        )}
      </div>

      <div className="flex shrink-0 gap-2 whitespace-nowrap text-xs text-ink-700 md:w-72 md:gap-4 md:text-sm">
        <span>
          <span className="text-ink-500">In </span>
          {record?.checkIn?.time ? formatTime(record.checkIn.time) : "—"}
        </span>
        <span>
          <span className="text-ink-500">Out </span>
          {record?.checkOut?.time ? formatTime(record.checkOut.time) : row.stillOpen ? "at work" : "—"}
        </span>
        <span>
          <span className="text-ink-500">Hrs </span>
          {hours == null ? "—" : hours.toFixed(1)}
        </span>
      </div>

      <div className="order-last min-w-0 basis-full text-sm empty:hidden">
        {late && late.level !== "on_time" && (
          <div className="text-ink-700">
            <span className="text-ink-500">Late {late.minutesLate} min: </span>
            {late.reason || <em className="text-danger-fg">no reason yet</em>}
            {late.decision && <Tag className="ml-2">{late.decision === "confirmed" ? "Counted" : "Excused"}</Tag>}
          </div>
        )}
        {early && (
          <div className="text-ink-700">
            <span className="text-ink-500">Left after {early.hours} h: </span>
            {early.reason || <em className="text-danger-fg">no reason yet</em>}
            {early.decision && <Tag className="ml-2">{early.decision === "half_day" ? "Half day" : "Excused"}</Tag>}
          </div>
        )}
        {row.leave && <div className="text-ink-700">On leave{row.leave.reason ? `: ${row.leave.reason}` : ""}</div>}
        {row.shortLeave && (
          <div className="text-ink-700" data-testid={`short-leave-${employee._id}`}>
            <span className="text-ink-500">Short leave from {row.shortLeave.from} for {row.shortLeave.hours} h</span>
            {row.shortLeave.reason ? `: ${row.shortLeave.reason}` : ""}
          </div>
        )}
        {row.sundayWorked && (
          <div className="text-ink-700">
            Worked on Sunday{row.compOffCredited ? <Tag className="ml-2" color="green">Comp-off given</Tag> : ""}
          </div>
        )}
        {flags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {flags.map((flag, index) => (
              <Tooltip key={`${flag.code}-${index}`} title={flag.detail}>
                <Tag color={record?.suspicionReview?.decision === "genuine" ? "default" : "red"} icon={<WarningOutlined />}>
                  {FLAG_LABELS[flag.code] || flag.code}
                </Tag>
              </Tooltip>
            ))}
            {record?.suspicionReview && (
              <Tag color={record.suspicionReview.decision === "fake" ? "red" : "green"}>
                {record.suspicionReview.decision === "fake" ? "Admin: fake" : "Admin: genuine"}
              </Tag>
            )}
          </div>
        )}
      </div>

      <div className="ml-auto flex flex-wrap justify-end gap-1.5 empty:hidden">
        {photo && (
          <Button size="small" icon={<PictureOutlined />} href={photo} target="_blank" rel="noreferrer">
            Photo
          </Button>
        )}
        {isAdmin && lateWaiting && (
          <>
            <Button size="small" danger icon={<CheckOutlined />} loading={busy} onClick={() => onLate("confirmed")} data-testid={`late-confirm-${employee._id}`}>
              Confirm late
            </Button>
            <Button size="small" icon={<CloseOutlined />} loading={busy} onClick={() => onLate("ignored")} data-testid={`late-ignore-${employee._id}`}>
              Ignore
            </Button>
          </>
        )}
        {isAdmin && earlyWaiting && (
          <>
            <Button size="small" danger loading={busy} onClick={() => onEarly("half_day")} data-testid={`early-half-${employee._id}`}>
              Half day
            </Button>
            <Button size="small" loading={busy} onClick={() => onEarly("ignored")} data-testid={`early-ignore-${employee._id}`}>
              Ignore early
            </Button>
          </>
        )}
        {isAdmin && suspiciousWaiting && (
          <>
            <Button size="small" loading={busy} onClick={onGenuine} data-testid={`suspicion-genuine-${employee._id}`}>
              Genuine
            </Button>
            <Button size="small" danger loading={busy} onClick={onFake} data-testid={`suspicion-fake-${employee._id}`}>
              Fake
            </Button>
          </>
        )}
        {isAdmin && row.sundayWorked && !row.compOffCredited && record?._id && (
          <Button size="small" type="primary" loading={busy} onClick={onSunday} data-testid={`sunday-approve-${employee._id}`}>
            Approve comp-off
          </Button>
        )}
        {/* A forgotten check-out (audit, 2026-12-14): the admin closes the
            shift at the time the person actually left. */}
        {isAdmin && row.stillOpen && record?._id && (
          <Button size="small" onClick={onCloseShift} data-testid={`close-shift-${employee._id}`}>
            Close shift
          </Button>
        )}
        {isAdmin && (
          <Button size="small" icon={<EditOutlined />} onClick={onMark} data-testid={`mark-${employee._id}`}>
            Mark
          </Button>
        )}
      </div>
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
