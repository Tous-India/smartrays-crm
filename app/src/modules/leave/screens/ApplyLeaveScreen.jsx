import { useState } from "react";
import { StyleSheet, Text } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import DateField from "../../../components/DateField";
import ToggleRow from "../../../components/ToggleRow";
import ChoiceChips from "../../../components/ChoiceChips";
import TextField from "../../../components/TextField";
import Button from "../../../components/Button";
import FormSection from "../../../components/FormSection";
import StickyFooter from "../../../components/StickyFooter";
import ErrorBanner from "../../../components/ErrorBanner";
import OfflineNote from "../../../components/OfflineNote";
import TimeField from "../components/TimeField";
import LongLeaveReason from "../components/LongLeaveReason";
import useIsOnline from "../../../hooks/useIsOnline";
import { requestLeave } from "../api/leaveApi";
import {
  LEAVE_TYPES,
  LONG_REASON_MIN_LENGTH,
  SHORT_LEAVE_HOURS,
  allowsHalfDay as typeAllowsHalfDay,
  buildLeavePayload,
  choosesLeaveType,
  longReasonIsEnough,
  needsLongReason as typeNeedsLongReason,
} from "../leave.utils";
import useSessionStore from "../../../store/sessionStore";
import { messageFromError } from "../../../utils/apiError.utils";
import { useRequestKeys } from "../../../api/sendOnce";
import { colors, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";
import { confirmDone } from "../../../feedback/feedback";

/**
 * Apply for leave (app-plan.md §1.6): a date range, the half-day switch,
 * the type, and a reason — the exact body `POST /leave/request` validates.
 * The app checks only what would be a wasted request (nothing picked, no
 * reason); every rule about leave — the monthly quota, the half-day-is-one-
 * day rule, overlaps — is the server's, and its refusal is shown word for
 * word.
 *
 * Owner's leave rules, Part 2 (2026-12-11):
 *   Comp-off     full days only (no half-day switch)
 *   Short leave  one day, a start time and 0.5–2 hours (shortLeaveFrom,
 *                shortLeaveHours); no end date, no half day
 *   More than 5 days at one time: a written reason (longLeaveReason, at
 *                least 10 letters), and the admin must approve it.
 *
 * Offline the button stays, disabled, with the reason (§3.3): a request is
 * a server record, not something to queue.
 *
 * Restyled 2026-12-12 (app redesign v2): the fields grouped in white
 * sections (Leave type, Dates, Reason), Submit in the sticky footer.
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
  const [shortFrom, setShortFrom] = useState(null);
  const [shortHours, setShortHours] = useState(null);
  const [longReason, setLongReason] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isShort = showType && type === "short_leave";
  const sentType = showType ? type : undefined;
  const allowsHalfDay = typeAllowsHalfDay(sentType);
  const needsLongReason = typeNeedsLongReason(sentType, startDate, endDate);

  // A field's own message goes away the moment the field is filled in.
  function clearFieldError(field) {
    setFieldErrors((current) => (current[field] ? { ...current, [field]: undefined } : current));
  }

  function handleStartChange(date) {
    setStartDate(date);
    clearFieldError("startDate");

    // A half day and a short leave are one day; otherwise the end never sits before the start.
    if (isHalfDay || isShort || !endDate || endDate < date) {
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

  function handleLongReasonChange(text) {
    setLongReason(text);
    clearFieldError("longReason");
  }

  function handleShortFromChange(value) {
    setShortFrom(value);
    clearFieldError("shortFrom");
  }

  function handleShortHoursChange(value) {
    setShortHours(value);
    clearFieldError("shortHours");
  }

  function handleHalfDayChange(next) {
    setIsHalfDay(next);

    if (next && startDate) {
      setEndDate(startDate);
    }
  }

  function handleTypeChange(next) {
    setType(next);

    // Comp-off and short leave have no half day; a short leave is one day.
    if (next === "comp_off" || next === "short_leave") {
      setIsHalfDay(false);
    }

    if (next === "short_leave" && startDate) {
      setEndDate(startDate);
    }
  }

  async function handleSubmit() {
    if (isSubmitting) {
      return;
    }

    const errors = {};

    if (!startDate) {
      errors.startDate = isShort ? t("Pick the day") : t("Pick the first day");
    }

    if (!isShort && !endDate) {
      errors.endDate = t("Pick the last day");
    }

    if (!reason.trim()) {
      errors.reason = t("A reason is required");
    }

    if (isShort && !shortFrom) {
      errors.shortFrom = t("Pick the time the short leave starts");
    }

    if (isShort && !shortHours) {
      errors.shortHours = t("Pick how many hours");
    }

    if (needsLongReason && !longReasonIsEnough(longReason)) {
      errors.longReason = t("Write at least {count} letters", { count: LONG_REASON_MIN_LENGTH });
    }

    setFieldErrors(errors);
    setServerError(null);

    if (Object.keys(errors).length > 0) {
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = buildLeavePayload({ startDate, endDate, type: sentType, isHalfDay, reason, shortFrom, shortHours, longReason });
      await requestLeave(payload, { requestKey: keyFor(payload) });
      navigation.goBack();
      confirmDone(t("Leave request sent"), { afterLeaving: true });
    } catch (error) {
      setServerError(messageFromError(error));
      setIsSubmitting(false);
    }
  }

  return (
    <Screen
      testID="apply-leave-screen"
      footer={
        <StickyFooter>
          <ErrorBanner message={serverError} testID="apply-leave-error" />
          {!isOnline ? <OfflineNote what={t("applying for leave")} /> : null}
          <Button title={t("Submit request")} icon="send-outline" size="lg" onPress={handleSubmit} loading={isSubmitting} disabled={!isOnline} testID="apply-leave-submit" />
        </StickyFooter>
      }
    >
      <ScreenHeader title={t("Apply for leave")} onBack={() => navigation.goBack()} />

      <FormSection title={t("Leave type")}>
        {showType ? (
          <ChoiceChips options={LEAVE_TYPES.map((option) => ({ ...option, label: t(option.label) }))} value={type} onChange={handleTypeChange} testID="apply-leave-type" />
        ) : (
          <Text style={[typography.small, styles.note]} testID="apply-leave-paid-note">
            {t("You don't choose paid or unpaid. If this month's free paid day is unused, one day becomes paid when your leave is approved.")}
          </Text>
        )}
      </FormSection>

      <FormSection title={t("Dates")}>
        <DateField
          label={isShort ? t("Day") : t("From")}
          value={startDate}
          onChange={handleStartChange}
          error={fieldErrors.startDate}
          testID="apply-leave-start"
        />

        {isShort ? (
          <>
            <TimeField label={t("Starts at")} value={shortFrom} onChange={handleShortFromChange} error={fieldErrors.shortFrom} testID="apply-leave-short-from" />
            <Text style={[typography.label, styles.fieldLabel]}>{t("How many hours")}</Text>
            <ChoiceChips
              options={SHORT_LEAVE_HOURS.map((hours) => ({ value: hours, label: t("{hours} h", { hours }) }))}
              value={shortHours}
              onChange={handleShortHoursChange}
              testID="apply-leave-short-hours"
            />
            {fieldErrors.shortHours ? <Text style={styles.error}>{fieldErrors.shortHours}</Text> : null}
            <Text style={[typography.small, styles.note]} testID="apply-leave-short-note">
              {t("A short leave is part of one day, up to 2 hours. Up to 2 short leaves a month.")}
            </Text>
          </>
        ) : (
          <>
            <DateField
              label={t("To")}
              value={endDate}
              onChange={handleEndChange}
              minimumDate={startDate || undefined}
              error={fieldErrors.endDate}
              testID="apply-leave-end"
            />
            {allowsHalfDay ? (
              <ToggleRow
                label={t("Half day")}
                hint={t("One day only — the end date follows the start")}
                value={isHalfDay}
                onValueChange={handleHalfDayChange}
                testID="apply-leave-half-day"
              />
            ) : (
              <Text style={[typography.small, styles.note]} testID="apply-leave-comp-off-note">
                {t("A comp-off is a full day off, earned by working on a Sunday.")}
              </Text>
            )}
          </>
        )}
      </FormSection>

      <FormSection>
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

        {needsLongReason ? <LongLeaveReason value={longReason} onChangeText={handleLongReasonChange} error={fieldErrors.longReason} editable={!isSubmitting} /> : null}
      </FormSection>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fieldLabel: { marginBottom: spacing.sm },
  note: { marginBottom: spacing.md },
  error: { ...typography.small, color: colors.danger, marginTop: -spacing.sm, marginBottom: spacing.md },
  reason: { minHeight: 88, textAlignVertical: "top" },
});

export default ApplyLeaveScreen;
