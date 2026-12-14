import { useCallback, useEffect, useState } from "react";
import dayjs from "dayjs";
import { App, Button, DatePicker, Tag } from "antd";
import { decideEarly, decideLate, getLateReview } from "../api/attendanceApi";
import { EmptyState, ErrorState } from "../../../components/ui/SectionCard";
import { formatDate, formatTime } from "../../../utils/date.utils";

/**
 * The month's lates and early check-outs, person by person (owner,
 * 2026-12-11). The admin reads each reason and taps Confirm (counts toward
 * the deduction) or Ignore (genuine reason). The deduction shown follows the
 * table: 0–2 nothing · 3 → ½ day · 4 → 1 · 5 → 1½ · 6 → 2 · each further +½.
 */
function LateReviewView() {
  const { message } = App.useApp();
  const [month, setMonth] = useState(() => dayjs());
  const [people, setPeople] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);
  const monthKey = month.format("YYYY-MM");

  const load = useCallback(async () => {
    setError(null);

    try {
      const response = await getLateReview(monthKey);
      setPeople(response.data.data);
    } catch (loadError) {
      setError(loadError);
    }
  }, [monthKey]);

  useEffect(() => {
    setPeople(null);
    load();
  }, [load]);

  async function decide(id, action, done) {
    setBusy(id);

    try {
      await action();
      message.success(done);
      await load();
    } catch (actionError) {
      message.error(actionError?.response?.data?.message || "Could not save — please try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-4" data-testid="late-review">
      <div className="flex flex-wrap items-center gap-3">
        <DatePicker picker="month" value={month} onChange={(value) => value && setMonth(value)} allowClear={false} format="MMM YYYY" aria-label="Month" />
        <span className="text-sm text-ink-500">Only lates you confirm count: 3 → ½ day, 4 → 1 day, 5 → 1½, 6 → 2, each more +½.</span>
      </div>

      {error ? (
        <ErrorState message="Couldn't load the month's lates" onRetry={load} />
      ) : people === null ? (
        <div className="py-10 text-center text-ink-500">Loading…</div>
      ) : people.length === 0 ? (
        <EmptyState title="No lates or early check-outs" description="Nobody was late or left early this month." />
      ) : (
        people.map((person) => (
          <div key={person.employeeId} className="rounded-lg border border-ink-200 bg-white p-3" data-testid={`late-person-${person.employeeId}`}>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="font-medium text-ink-900">{person.name || "Removed person"}</span>
              <Tag>{person.confirmedLates} confirmed</Tag>
              <Tag color={person.lateDeductionDays ? "red" : "default"}>
                Deduction: {person.lateDeductionDays ? `${person.lateDeductionDays} day${person.lateDeductionDays === 1 ? "" : "s"}` : "none"}
              </Tag>
              {person.waiting > 0 && <Tag color="gold">{person.waiting} waiting for you</Tag>}
            </div>

            <div className="flex flex-col divide-y divide-ink-100">
              {person.lates.map((late) => (
                <div key={late.recordId} className="flex flex-col gap-2 py-2 md:flex-row md:items-center">
                  <div className="text-sm md:w-64">
                    <Tag color={late.level === "red" ? "red" : "orange"}>{late.level === "red" ? "Late" : "Orange"}</Tag>
                    {formatDate(late.date)} · in {formatTime(late.checkIn)} ({late.minutesLate} min)
                  </div>
                  <div className="flex-1 text-sm text-ink-700">{late.reason || <em className="text-danger-fg">no reason given</em>}</div>
                  <div className="flex gap-2">
                    {late.decision ? (
                      <>
                        <Tag color={late.decision === "confirmed" ? "red" : "green"}>{late.decision === "confirmed" ? "Counted" : "Excused"}</Tag>
                        {/* A wrong tap can be put right (audit, 2026-12-14). */}
                        <Button
                          size="small"
                          type="link"
                          loading={busy === late.recordId}
                          onClick={() =>
                            late.decision === "confirmed"
                              ? decide(late.recordId, () => decideLate(late.recordId, "ignored"), "Late excused")
                              : decide(late.recordId, () => decideLate(late.recordId, "confirmed"), "Counted as late")
                          }
                        >
                          {late.decision === "confirmed" ? "Excuse instead" : "Count instead"}
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button size="small" danger loading={busy === late.recordId} onClick={() => decide(late.recordId, () => decideLate(late.recordId, "confirmed"), "Counted as late")}>
                          Confirm
                        </Button>
                        <Button size="small" loading={busy === late.recordId} onClick={() => decide(late.recordId, () => decideLate(late.recordId, "ignored"), "Late excused")}>
                          Ignore
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
              {person.earlyCheckOuts.map((early) => (
                <div key={`early-${early.recordId}`} className="flex flex-col gap-2 py-2 md:flex-row md:items-center">
                  <div className="text-sm md:w-64">
                    <Tag color="purple">Left early</Tag>
                    {formatDate(early.date)} · out {formatTime(early.checkOut)} ({early.hours} h)
                  </div>
                  <div className="flex-1 text-sm text-ink-700">{early.reason || <em className="text-danger-fg">no reason given</em>}</div>
                  <div className="flex gap-2">
                    {early.decision ? (
                      <>
                        <Tag color={early.decision === "half_day" ? "red" : "green"}>{early.decision === "half_day" ? "Half day" : "Excused"}</Tag>
                        <Button
                          size="small"
                          type="link"
                          loading={busy === early.recordId}
                          onClick={() =>
                            early.decision === "half_day"
                              ? decide(early.recordId, () => decideEarly(early.recordId, "ignored"), "Excused")
                              : decide(early.recordId, () => decideEarly(early.recordId, "half_day"), "Made a half day")
                          }
                        >
                          {early.decision === "half_day" ? "Excuse instead" : "Make half day"}
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button size="small" danger loading={busy === early.recordId} onClick={() => decide(early.recordId, () => decideEarly(early.recordId, "half_day"), "Made a half day")}>
                          Half day
                        </Button>
                        <Button size="small" loading={busy === early.recordId} onClick={() => decide(early.recordId, () => decideEarly(early.recordId, "ignored"), "Excused")}>
                          Ignore
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
}

export default LateReviewView;
