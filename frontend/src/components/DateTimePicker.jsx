import { useState } from "react";
import { Button, DatePicker, TimePicker } from "antd";

/** "14 Dec 2026, 3:30 PM" — the CRM's one way of showing a date and time. */
export const DATE_TIME_FORMAT = "DD MMM YYYY, h:mm A";

/** Hours and minutes only (no seconds), 12-hour with AM/PM. */
export const SHOW_TIME_12H = { format: "h:mm A", use12Hours: true };

/**
 * The date-and-time pickers' shared behaviour (client bug, 14 Dec 2026: "the
 * follow-up date-time picker has no visible confirm, so saving uses the
 * current date/time").
 *
 * - Picking commits. `needConfirm={false}`: a picked day/time is kept even
 *   when the person clicks away without OK (11 Dec walk-through: it used to
 *   be thrown away). AntD sends `onChange` when the picker closes.
 * - An OK is still visible. AntD hides its own OK when `needConfirm` is off,
 *   so this adds one in the footer; it only closes the picker, and closing
 *   is what commits the picked value.
 * - No "Now". With AntD's OK hidden, "Now" was the only button left in the
 *   picker; pressing it as if it were the confirm replaced the picked day and
 *   time with the current moment — the value that then got saved.
 *
 * `open`/`onOpenChange` still work when a caller controls the picker itself
 * (LeadFollowUpCell's icon mode).
 */
function useConfirmFooter({ open, onOpenChange, renderExtraFooter, okTestId }) {
  const [ownOpen, setOwnOpen] = useState(false);
  const isControlled = open !== undefined;

  function changeOpen(next) {
    if (!isControlled) {
      setOwnOpen(next);
    }
    onOpenChange?.(next);
  }

  return {
    open: isControlled ? open : ownOpen,
    onOpenChange: changeOpen,
    needConfirm: false,
    showNow: false,
    renderExtraFooter: (mode) => (
      <div className="flex items-center justify-end gap-2 py-1">
        {renderExtraFooter ? <div className="mr-auto">{renderExtraFooter(mode)}</div> : null}
        <Button
          type="primary"
          size="small"
          data-testid={okTestId}
          onClick={(event) => {
            // The popup is a portal, so a click still bubbles to the picker's
            // React parents (a clickable table row, for one).
            event.stopPropagation();
            changeOpen(false);
          }}
        >
          OK
        </Button>
      </div>
    ),
  };
}

/** A date and time: AntD's DatePicker with `showTime`, the CRM's format, and the confirm rules above. */
function DateTimePicker({ open, onOpenChange, renderExtraFooter, okTestId, showTime = SHOW_TIME_12H, format = DATE_TIME_FORMAT, ...rest }) {
  const confirm = useConfirmFooter({ open, onOpenChange, renderExtraFooter, okTestId });
  return <DatePicker showTime={showTime} format={format} {...rest} {...confirm} />;
}

/** A time of day only: AntD's TimePicker with the same confirm rules. */
export function TimeOfDayPicker({ open, onOpenChange, renderExtraFooter, okTestId, ...rest }) {
  const confirm = useConfirmFooter({ open, onOpenChange, renderExtraFooter, okTestId });
  return <TimePicker {...rest} {...confirm} />;
}

export default DateTimePicker;
