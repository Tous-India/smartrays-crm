import { useEffect, useState } from "react";
import { StyleSheet, Text } from "react-native";
import { getLeaveApprovalPreview } from "../api/teamApi";
import { spacing, typography } from "../../../theme";
import { TONES } from "../../../theme/tones";
import { isHindi, t } from "../../../i18n";
import { knownServerMessageInHindi } from "../../../i18n/serverMessages";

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
    return <Text style={styles.muted}>{t("Paid or unpaid is decided when you approve.")}</Text>;
  }
  if (!preview) {
    return <Text style={styles.muted}>{t("Checking the free paid day…")}</Text>;
  }
  // Part 2 (2026-12-11): a comp-off or a short leave never uses the free paid day.
  if (preview.type === "comp_off" || preview.type === "short_leave") {
    return (
      <Text style={[styles.line, { color: TONES.success.fg }]} testID="leave-approval-preview">
        {preview.type === "comp_off"
          ? t("Recorded as Comp-off: one earned comp-off is used for each day.")
          : t("Recorded as a short leave: part of one day.")}
      </Text>
    );
  }
  // Asked for as Paid and past the limit: approving would be refused, as on the web.
  if (preview.blockedReason) {
    const reason = (isHindi() && knownServerMessageInHindi(preview.blockedReason)) || preview.blockedReason;
    return (
      <Text style={[styles.line, { color: TONES.warning.fg }]} testID="leave-approval-preview">
        {t("This can't be approved as Paid: {reason} Decline it so they can ask again as Unpaid.", { reason })}
      </Text>
    );
  }
  return (
    <Text style={[styles.line, { color: preview.willBePaid ? TONES.success.fg : TONES.warning.fg }]} testID="leave-approval-preview">
      {preview.willBePaid
        ? t("Recorded as Paid: this uses their one free paid day for the month.")
        : t("Recorded as Unpaid: their free paid day is already used this month, or the leave is longer than one day.")}
    </Text>
  );
}

const styles = StyleSheet.create({
  muted: { ...typography.small, marginTop: spacing.sm },
  line: { ...typography.small, marginTop: spacing.sm, fontWeight: "600" },
});

export default LeaveApprovalPreview;
