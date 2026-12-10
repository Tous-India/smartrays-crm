import { useState } from "react";
import { StyleSheet, Text } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import DateField from "../../../components/DateField";
import ToggleRow from "../../../components/ToggleRow";
import SegmentedControl from "../../../components/SegmentedControl";
import TextField from "../../../components/TextField";
import PrimaryButton from "../../../components/PrimaryButton";
import ErrorBanner from "../../../components/ErrorBanner";
import OfflineNote from "../../../components/OfflineNote";
import useIsOnline from "../../../hooks/useIsOnline";
import { requestLeave } from "../api/leaveApi";
import { LEAVE_TYPES, choosesLeaveType } from "../leave.utils";
import useSessionStore from "../../../store/sessionStore";
import { toDateKey } from "../../../utils/date.utils";
import { messageFromError } from "../../../utils/apiError.utils";
import { useRequestKeys } from "../../../api/sendOnce";
import { spacing, typography } from "../../../theme";
import { t } from "../../../i18n";
import { confirmDone } from "../../../feedback/feedback";

/**
 * Apply for leave (app-plan.md §1.6): a date range, the half-day switch,
 * paid or unpaid, and a reason — the exact body `POST /leave/request`
 * validates. The app checks only what would be a wasted request (nothing
 * picked, no reason); every rule about leave — the monthly quota, the
 * half-day-is-one-day rule, overlaps — is the server's, and its refusal is
 * shown word for word.
 *
 * Offline the button stays, disabled, with the reason (§3.3): a request is
 * a server record, not something to queue.
 */
function ApplyLeaveScreen({ navigation }) {
  // Safe automatic retry (sendOnce.js): one ID per distinct request.
  const { keyFor } = useRequestKeys();
  const isOnline = useIsOnline();
  const [startDate, setStartDate] = useState(null);
  const [endDate, setEndDate] = useState(null);
  const [isHalfDay, setIsHalfDay] = useState(false);
  // Unpaid by default (owner, 2026-12-08): approval grants the free paid day by itself.
  const [type, setType] = useState("unpaid");
  // Employees and sales associates do not choose (owner, 2026-12-10): no Type
  // control and no type sent; the server stores unpaid.
  const role = useSessionStore((state) => state.user?.role);
  const showType = choosesLeaveType(role);
  const [reason, setReason] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // A field's own message goes away the moment the field is filled in.
  function clearFieldError(field) {
    setFieldErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));
  }

  function handleStartChange(date) {
    setStartDate(date);
    clearFieldError("startDate");

    // A half day is one day; otherwise the end never sits before the start.
    if (isHalfDay || !endDate || endDate < date) {
      setEndDate(date);
      clearFieldError("endDate");
    }
  }

  function handleEndChange(date) {
    setEndDate(date);
    clearFieldError("endDate");
  }

  function handleReasonChange(text) {
    setReason(text);
    clearFieldError("reason");
  }

  function handleHalfDayChange(next) {
    setIsHalfDay(next);

    if (next && startDate) {
      setEndDate(startDate);
    }
  }

  async function handleSubmit() {
    if (isSubmitting) {
      return;
    }

    const errors = {};

    if (!startDate) {
      errors.startDate = t("Pick the first day");
    }

    if (!endDate) {
      errors.endDate = t("Pick the last day");
    }

    if (!reason.trim()) {
      errors.reason = t("A reason is required");
    }

    setFieldErrors(errors);
    setServerError(null);

    if (Object.keys(errors).length > 0) {
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        startDate: toDateKey(startDate),
        endDate: toDateKey(endDate),
        ...(showType ? { type } : {}),
        isHalfDay,
        reason: reason.trim(),
      };
      await requestLeave(payload, { requestKey: keyFor(payload) });
      navigation.goBack();
      confirmDone(t("Leave request sent"), { afterLeaving: true });
    } catch (error) {
      setServerError(messageFromError(error));
      setIsSubmitting(false);
    }
  }

  return (
    <Screen testID="apply-leave-screen">
      <ScreenHeader title={t("Apply for leave")} onBack={() => navigation.goBack()} />

      <ErrorBanner message={serverError} testID="apply-leave-error" />

      <DateField label={t("From")} value={startDate} onChange={handleStartChange} error={fieldErrors.startDate} testID="apply-leave-start" />
      <DateField
        label={t("To")}
        value={endDate}
        onChange={handleEndChange}
        minimumDate={startDate || undefined}
        error={fieldErrors.endDate}
        testID="apply-leave-end"
      />
      <ToggleRow
        label={t("Half day")}
        hint={t("One day only — the end date follows the start")}
        value={isHalfDay}
        onValueChange={handleHalfDayChange}
        testID="apply-leave-half-day"
      />

      {showType ? (
        <>
          <Text style={[typography.label, styles.typeLabel]}>{t("Type")}</Text>
          <SegmentedControl options={LEAVE_TYPES.map((option) => ({ ...option, label: t(option.label) }))} value={type} onChange={setType} testID="apply-leave-type" />
        </>
      ) : (
        <Text style={[typography.small, styles.typeLabel]} testID="apply-leave-paid-note">
          {t("You don't choose paid or unpaid. If this month's free paid day is unused, one day becomes paid when your leave is approved.")}
        </Text>
      )}

      <TextField
        label={t("Reason")}
        value={reason}
        onChangeText={handleReasonChange}
        error={fieldErrors.reason}
        placeholder={t("Why you need the time off")}
        multiline
        numberOfLines={3}
        autoCapitalize="sentences"
        editable={!isSubmitting}
        style={styles.reason}
        testID="apply-leave-reason"
      />

      <PrimaryButton title={t("Submit request")} icon="send" onPress={handleSubmit} loading={isSubmitting} disabled={!isOnline} testID="apply-leave-submit" />
      {!isOnline ? <OfflineNote what={t("applying for leave")} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  typeLabel: { marginBottom: spacing.sm },
  reason: { minHeight: 88, textAlignVertical: "top" },
});

export default ApplyLeaveScreen;
