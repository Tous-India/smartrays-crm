import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Card from "../../../components/Card";
import StatusPill from "../../../components/StatusPill";
import PrimaryButton from "../../../components/PrimaryButton";
import Button from "../../../components/Button";
import TextField from "../../../components/TextField";
import ErrorBanner from "../../../components/ErrorBanner";
import OfflineNote from "../../../components/OfflineNote";
import { arriveAtVisit, completeVisit } from "../api/visitApi";
import { VISIT_STATUS_TONE, distanceMeters, getFreshFix, plainDistance, visitStatusLabel } from "../visits.utils";
import { t } from "../../../i18n";
import { confirmDone } from "../../../feedback/feedback";
import { messageFromError } from "../../../utils/apiError.utils";
import { colors, spacing, typography } from "../../../theme";
import { formatTime } from "../../../utils/date.utils";

const time = (iso) => formatTime(iso);

/**
 * The site-visit part of a Service screen (2026-10-22). Three steps, one at
 * a time, each proved by the phone's location: "I've arrived" → site photos
 * → "Mark visit done". Each press takes a fresh GPS fix and lets the server
 * decide; when it refuses ("You are 3.2 km from the site…") the employee
 * reads exactly that. The phone also shows how far the site is after a fix.
 * Only the assignee sees the buttons (`canAct`).
 */
function VisitPanel({ visit, canAct, isOnline, onChanged, onTakePhoto, onFillSurvey }) {
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState(null);
  const [lastDistance, setLastDistance] = useState(null);
  const [notes, setNotes] = useState("");

  const arrived = Boolean(visit.arrival?.at);
  const done = Boolean(visit.completion?.at);

  async function withFix(key, action, doneMessage) {
    setBusy(key);
    setMessage(null);
    try {
      const coords = await getFreshFix();
      setLastDistance(distanceMeters(coords, visit.site));
      await action(coords);
      confirmDone(doneMessage);
      await onChanged();
    } catch (error) {
      setMessage(error.response || error.request ? messageFromError(error) : error.message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card testID="visit-panel">
      <View style={styles.header}>
        <Text style={typography.heading}>{t("Site visit")}</Text>
        <StatusPill label={visitStatusLabel(visit.status)} tone={VISIT_STATUS_TONE[visit.status]} testID="visit-status" />
      </View>
      {visit.siteAddress ? <Text style={[typography.body, styles.line]}>{visit.siteAddress}</Text> : null}
      <Text style={[typography.small, styles.line]}>
        {t("Arrived and Done work only within {radius} m of the site.", { radius: visit.radiusMeters })}
      </Text>
      {lastDistance !== null && !done ? (
        <Text style={[typography.body, styles.line, lastDistance > visit.radiusMeters && styles.far]} testID="visit-distance">
          {t("You are {distance} from the site.", { distance: plainDistance(lastDistance) })}
        </Text>
      ) : null}

      {arrived ? <Text style={[typography.body, styles.line]}>{t("Arrived {time}", { time: time(visit.arrival.at) })}</Text> : null}
      {arrived ? (
        <Text style={[typography.body, styles.line]} testID="visit-photo-count">
          {t("{count} site photo(s)", { count: visit.photoCount ?? visit.photos?.length ?? 0 })}
        </Text>
      ) : null}
      {done ? <Text style={[typography.body, styles.line]}>{t("Done {time}", { time: time(visit.completion.at) })}</Text> : null}

      <ErrorBanner message={message} testID="visit-error" />

      {canAct && !arrived ? (
        <PrimaryButton
          title={t("I've arrived")}
          icon="location"
          onPress={() => withFix("arrive", (coords) => arriveAtVisit(visit._id, coords), t("You have arrived"))}
          loading={busy === "arrive"}
          disabled={!isOnline || busy !== null}
          style={styles.button}
          testID="visit-arrive"
        />
      ) : null}

      {canAct && arrived && !done ? (
        <>
          <Button title={t("Take a site photo")} icon="camera-outline" variant="secondary" onPress={onTakePhoto} disabled={!isOnline || busy !== null} style={styles.button} testID="visit-photo" />
          <TextField label={t("What did you find? (optional)")} value={notes} onChangeText={setNotes} maxLength={1000} containerStyle={styles.button} testID="visit-notes" />
          <PrimaryButton
            title={t("Mark visit done")}
            icon="checkmark-circle"
            onPress={() => withFix("complete", (coords) => completeVisit(visit._id, { coords, notes: notes.trim() }), t("Visit done"))}
            loading={busy === "complete"}
            disabled={!isOnline || busy !== null}
            style={styles.button}
            testID="visit-done"
          />
        </>
      ) : null}

      {/* 2026-12-11: after the visit, the site survey (anyone who can open the visit; the server decides who may save). */}
      {done && onFillSurvey ? (
        <PrimaryButton title={t("Fill site survey")} icon="clipboard" onPress={onFillSurvey} disabled={!isOnline} style={styles.button} testID="visit-survey" />
      ) : null}

      {canAct && !done && !isOnline ? <OfflineNote what={t("recording the visit")} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  line: { marginTop: spacing.sm },
  far: { color: colors.danger, fontWeight: "600" },
  button: { marginTop: spacing.md },
});

export default VisitPanel;
