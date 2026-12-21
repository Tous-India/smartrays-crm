import { useState } from "react";
import { Link } from "react-router-dom";
import { Button, Modal } from "antd";
import { CameraOutlined, LogoutOutlined } from "@ant-design/icons";
import AttendanceCaptureFlow from "../../attendance/components/AttendanceCaptureFlow";
import { usePhoneShell } from "../../../layouts/phoneShell";
import dayjs from "dayjs";
import { ClockCircleOutlined, RightOutlined } from "@ant-design/icons";
import { usePermission } from "../../../hooks/usePermission";
import useMyAttendance from "../../attendance/hooks/useMyAttendance";
import { formatTime } from "../../../utils/date.utils";
import { ROUTE_PATHS } from "../../../constants/routePaths.constants";
import WidgetCard from "./WidgetCard";

function hoursText(fromIso, toIso) {
  const minutes = Math.max(0, dayjs(toIso).diff(dayjs(fromIso), "minute"));
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")} min`;
}

function MyDayCard() {
  const month = dayjs().format("YYYY-MM");
  const { records, openRecord, isLoading, error, refetch } = useMyAttendance(month);
  const today = dayjs();
  const todays = records.find((record) => record.checkIn?.time && dayjs(record.checkIn.time).isSame(today, "day"));
  const shift = openRecord || todays || null;
  const daysPresent = records.filter((record) => ["present", "half_day"].includes(record.status)).length;
  // Phones (18 Dec 2026): a big Check in / Check out button here, opening the
  // same selfie + GPS flow as the small ▶ in the header (which stays).
  const isPhone = usePhoneShell();
  const [captureMode, setCaptureMode] = useState(null); // "check-in" | "check-out"

  let state;
  if (openRecord) {
    const onBreak = Boolean(openRecord.breakIn?.time) && !openRecord.breakOut?.time;
    state = {
      key: "checked_in",
      title: onBreak ? "On a break" : "Checked in",
      detail: `Since ${formatTime(openRecord.checkIn.time)} · ${hoursText(openRecord.checkIn.time, today)} so far`,
      className: "bg-success-bg text-success-fg",
    };
  } else if (shift?.checkOut?.time) {
    state = {
      key: "checked_out",
      title: "Checked out",
      detail: `${formatTime(shift.checkIn.time)} – ${formatTime(shift.checkOut.time)} · ${hoursText(shift.checkIn.time, shift.checkOut.time)}`,
      className: "bg-ink-100 text-ink-700",
    };
  } else {
    state = {
      key: "not_checked_in",
      title: "Not checked in yet",
      detail: isPhone ? "Tap Check in to start your day." : "Use Check in at the top of the page to start your day.",
      className: "bg-warning-bg text-warning-fg",
    };
  }

  return (
    <WidgetCard
      title="My day"
      subtitle={today.format("dddd, D MMMM")}
      icon={<ClockCircleOutlined />}
      isLoading={isLoading}
      error={error}
      onRetry={refetch}
      extra={
        <Link to={ROUTE_PATHS.ATTENDANCE} className="inline-flex items-center gap-1 text-sm font-medium">
          My attendance <RightOutlined className="text-[10px]" />
        </Link>
      }
    >
      <div className={`rounded-lg px-4 py-3 ${state.className}`} data-testid={`my-day-${state.key}`}>
        <div className="text-base font-semibold">{state.title}</div>
        <div className="text-sm opacity-90">{state.detail}</div>
      </div>
      {isPhone && state.key === "not_checked_in" && (
        <Button type="primary" block icon={<CameraOutlined />} onClick={() => setCaptureMode("check-in")} className="!mt-3 !h-11 !text-[15px] !font-semibold" data-testid="my-day-check-in">
          Check in
        </Button>
      )}
      {isPhone && state.key === "checked_in" && state.title !== "On a break" && (
        <Button block icon={<LogoutOutlined />} onClick={() => setCaptureMode("check-out")} className="!mt-3 !h-11 !text-[15px] !font-semibold" data-testid="my-day-check-out">
          Check out · in since {formatTime(openRecord.checkIn.time)}
        </Button>
      )}
      <div className="mt-3 text-sm text-ink-600">
        Days present this month: <strong className="tabular-nums text-ink-900">{daysPresent}</strong>
      </div>
      <Modal
        title={captureMode === "check-out" ? "Check Out" : "Check In"}
        open={Boolean(captureMode)}
        onCancel={() => setCaptureMode(null)}
        footer={null}
        destroyOnHidden
      >
        <AttendanceCaptureFlow isCheckedIn={captureMode === "check-out"} onCancel={() => setCaptureMode(null)} onDone={() => setCaptureMode(null)} />
      </Modal>
    </WidgetCard>
  );
}

/**
 * The employee's own day (UI redesign 2026-12): checked in or not, since
 * when, hours so far, and days present this month — from GET /attendance/me,
 * the same call the attendance header control uses. Read-only: checking in
 * stays in the top bar's attendance control (camera and location), not here.
 *
 * GET /attendance/me needs no grant, but this card is for people whose day is
 * tracked, so it shows with the own-location grant (location.view) that every
 * field role holds by default; the hook only mounts past that gate.
 */
function MyDayWidget() {
  const canView = usePermission("location", "view");
  return canView ? <MyDayCard /> : null;
}

export default MyDayWidget;
