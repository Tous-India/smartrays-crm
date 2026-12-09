import { useEffect, useState } from "react";
import dayjs from "dayjs";
import { Button, Space, Tag, Tooltip, App } from "antd";
import SectionCard from "../../../components/ui/SectionCard";
import { statusTagColor } from "../../../theme/status";
import { tones } from "../../../theme/tokens";
import useMyAttendance from "../hooks/useMyAttendance";
import { requestGeolocationOnce } from "../hooks/useGeolocation";
import AttendanceCaptureFlow from "./AttendanceCaptureFlow";
import { breakIn, breakOut } from "../api/attendanceApi";

const CURRENT_MONTH = dayjs().format("YYYY-MM");

/**
 * The primary daily action: check in at the start of a shift, check out at
 * the end. Fetches current status on mount rather than assuming — the
 * "already checked in" case (page loaded mid-shift) is a real, explicit
 * requirement, not just a nice-to-have.
 *
 * Deliberately lives only on `/attendance` (not also duplicated onto
 * `/dashboard`) — Dashboard's own composition is Phase 9's still-unbuilt
 * "Dashboard polish" (§7.13/§10), out of scope for this task; adding it
 * there too would mean guessing at a layout that task hasn't designed yet.
 */
function CheckInOutWidget() {
  const { message } = App.useApp();
  const { openRecord, isLoading, refetch } = useMyAttendance(CURRENT_MONTH);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isSubmittingBreak, setIsSubmittingBreak] = useState(false);
  const [now, setNow] = useState(() => dayjs());

  const isCheckedIn = Boolean(openRecord);

  // Break state machine (§7.4c): Not Checked In -> Checked In -> (On Break)
  // -> Checked In -> Checked Out. A single break per shift — `hasUsedBreak`
  // is true once both breakIn and breakOut are set, at which point Break In
  // never shows again this shift (matches the backend's own "one break per
  // shift" rejection).
  const isOnBreak = Boolean(openRecord?.breakIn?.time) && !openRecord?.breakOut?.time;
  const hasUsedBreak = Boolean(openRecord?.breakIn?.time) && Boolean(openRecord?.breakOut?.time);
  const canBreakIn = isCheckedIn && !isOnBreak && !hasUsedBreak;

  useEffect(() => {
    if (!isCheckedIn) {
      return undefined;
    }

    const interval = setInterval(() => setNow(dayjs()), 1000);
    return () => clearInterval(interval);
  }, [isCheckedIn]);

  // The heartbeat/ping loop is NOT mounted here any more (§7.71). This widget
  // only exists on /attendance, so mounting it here stopped tracking the
  // moment the employee navigated anywhere else. It lives in
  // `layouts/HeaderAttendanceControl.jsx` now, which is on every page.

  function handleStartCapture() {
    setIsCapturing(true);
  }

  function handleCancelCapture() {
    setIsCapturing(false);
  }

  /**
   * Break In/Out — no camera step and no "confirm" review screen, unlike
   * check-in/check-out above: a single click captures the location and
   * submits immediately, since there's no photo to review first.
   */
  async function handleBreakIn() {
    setIsSubmittingBreak(true);

    try {
      const coords = await requestGeolocationOnce();
      await breakIn({ coords });
      message.success("Break started");
      refetch();
    } catch (error) {
      message.error(error.message || "Could not start your break — please try again.");
    } finally {
      setIsSubmittingBreak(false);
    }
  }

  async function handleBreakOut() {
    setIsSubmittingBreak(true);

    try {
      const coords = await requestGeolocationOnce();
      await breakOut({ coords });
      message.success("Break ended");
      refetch();
    } catch (error) {
      message.error(error.message || "Could not end your break — please try again.");
    } finally {
      setIsSubmittingBreak(false);
    }
  }

  if (isLoading) {
    return (
      <SectionCard title="Attendance" isLoading skeletonRows={2} />
    );
  }

  return (
    <SectionCard title="Attendance" className="!h-auto">
      {!isCapturing && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {isCheckedIn ? (
            <div>
              <Tag color={statusTagColor("attendance", "present")}>Checked In</Tag>
              {isOnBreak && (
                // No "on break" status in theme/status.js: the warning tone,
                // the same amber as the timeline's break band.
                <Tag color={tones.warning.tag} data-testid="on-break-tag">
                  On Break since {dayjs(openRecord.breakIn.time).format("h:mm A")}
                </Tag>
              )}
              <Tooltip title="Sending periodic heartbeat + location pings while you're checked in">
                <span
                  className="ml-1 inline-flex items-center gap-1 text-xs text-ink-500"
                  data-testid="tracking-indicator"
                >
                  <span className="h-2 w-2 animate-pulse rounded-full bg-success-solid" />
                  Tracking active
                </span>
              </Tooltip>
              <div className="mt-2 text-lg font-semibold text-ink-900 tabular-nums" data-testid="elapsed-time">
                Elapsed: {formatElapsed(openRecord.checkIn.time, now)}
              </div>
            </div>
          ) : (
            <Tag>Not Checked In</Tag>
          )}

          <Space>
            {canBreakIn && (
              <Button onClick={handleBreakIn} loading={isSubmittingBreak}>
                Break In
              </Button>
            )}
            {isOnBreak && (
              <Button onClick={handleBreakOut} loading={isSubmittingBreak}>
                Break Out
              </Button>
            )}
            <Tooltip title={isOnBreak ? "End your break before checking out" : ""}>
              <Button type="primary" onClick={handleStartCapture} disabled={isOnBreak}>
                {isCheckedIn ? "Check Out" : "Check In"}
              </Button>
            </Tooltip>
          </Space>
        </div>
      )}

      {/* No `refetch()` in `onDone` — `AttendanceCaptureFlow` broadcasts via
          `notifyAttendanceChanged()`, which this component's own
          `useMyAttendance` is subscribed to, so refetching here as well
          would just fire a second identical request. */}
      {isCapturing && (
        <AttendanceCaptureFlow
          isCheckedIn={isCheckedIn}
          onCancel={handleCancelCapture}
          onDone={() => setIsCapturing(false)}
        />
      )}
    </SectionCard>
  );
}

function formatElapsed(checkInTime, now) {
  const diffSeconds = Math.max(0, now.diff(dayjs(checkInTime), "second"));
  const hours = Math.floor(diffSeconds / 3600);
  const minutes = Math.floor((diffSeconds % 3600) / 60);
  const seconds = diffSeconds % 60;

  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export default CheckInOutWidget;
