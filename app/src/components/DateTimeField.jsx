import { useState } from "react";
import DateField from "./DateField";
import TimeField from "../modules/leave/components/TimeField";

/**
 * A date and a time of day, picked one after the other (client bug,
 * 14 Dec 2026: "NEW LEAD — follow-up date & time ... saving uses the current
 * date/time"). Android has no single date-and-time dialog, so this chains
 * the phone's two: OK on the date dialog opens the time dialog straight
 * away. Both fields always show what was picked; cancelling the time dialog
 * keeps the date and the time already shown.
 *
 * The value stays two parts — `day` (a Date at local midnight) and `time`
 * ("HH:MM") — which the caller joins when saving (sales.utils#followUpIso).
 * `defaultTime` is what the time field shows (and so what is saved) before a
 * time is picked. `alwaysShowTime` shows the time field before a day is set.
 *
 * testIDs: `${testID}-date` and `${testID}-time`.
 */
function DateTimeField({
  dateLabel,
  timeLabel,
  day,
  time,
  onDayChange,
  onTimeChange,
  minimumDate,
  maximumDate,
  defaultTime = "10:00",
  alwaysShowTime = false,
  testID,
}) {
  const [isTimeOpen, setIsTimeOpen] = useState(false);

  function handleDayPicked(picked) {
    onDayChange(picked);
    setIsTimeOpen(true);
  }

  return (
    <>
      <DateField
        label={dateLabel}
        value={day}
        onChange={handleDayPicked}
        minimumDate={minimumDate}
        maximumDate={maximumDate}
        testID={testID ? `${testID}-date` : undefined}
      />
      {day || alwaysShowTime ? (
        <TimeField
          label={timeLabel}
          value={time || defaultTime}
          onChange={onTimeChange}
          open={isTimeOpen}
          onOpenChange={setIsTimeOpen}
          testID={testID ? `${testID}-time` : undefined}
        />
      ) : null}
    </>
  );
}

export default DateTimeField;
