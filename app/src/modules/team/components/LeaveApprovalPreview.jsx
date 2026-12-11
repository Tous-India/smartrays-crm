import { useEffect, useState } from "react";
import { StyleSheet, Text } from "react-native";
import { getLeaveApprovalPreview } from "../api/teamApi";
import { colors, spacing, typography } from "../../../theme";
import { TONES } from "../../../theme/tones";
import { t } from "../../../i18n";

/**
 * Inside the "Approve leave?" sheet (2026-12-10), the same line the web
 * shows: whether approving uses the person's one free paid day this month.
 * Asks the server when the sheet opens; the server still decides on Approve.
 */
function LeaveApprovalPreview({ leaveId }) {
  const [preview, setPreview] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    getLeaveApprovalPreview(leaveId)
      .then((response) => active && setPreview(response.data.data))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [leaveId]);

  if (failed) {
    return <Text style={[typography.small, styles.muted]}>{t("Paid or unpaid is decided when you approve.")}</Text>;
  }
  if (!preview) {
    return <Text style={[typography.small, styles.muted]}>{t("Checking the free paid day…")}</Text>;
  }
  // Part 2 (2026-12-11): a comp-off or a short leave never uses the free paid day.
  if (preview.type === "comp_off" || preview.type === "short_leave") {
    return (
      <Text style={[typography.body, styles.line, { color: TONES.success.fg }]} testID="leave-approval-preview">
        {preview.type === "comp_off"
          ? t("Recorded as Comp-off: one earned comp-off is used for each day.")
          : t("Recorded as a short leave: part of one day.")}
      </Text>
    );
  }
  return (
    <Text style={[typography.body, styles.line, { color: preview.willBePaid ? TONES.success.fg : TONES.warning.fg }]} testID="leave-approval-preview">
      {preview.willBePaid
        ? t("Recorded as Paid: this uses their one free paid day for the month.")
        : t("Recorded as Unpaid: their free paid day is already used this month, or the leave is longer than one day.")}
    </Text>
  );
}

const styles = StyleSheet.create({
  muted: { color: colors.textSecondary, marginTop: spacing.sm },
  line: { marginTop: spacing.sm, fontWeight: "600" },
});

export default LeaveApprovalPreview;
