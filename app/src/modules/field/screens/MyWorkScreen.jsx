import { useCallback, useState } from "react";
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Screen from "../../../components/Screen";
import FieldHeader from "../components/FieldHeader";
import useServerData from "../../../hooks/useServerData";
import useSessionStore from "../../../store/sessionStore";
import { JOB_KINDS, JOB_STEPS, loadMyWork, telUrl } from "../field.utils";
import { surveyTargetOfVisit } from "../../survey/survey.utils";
import { NEW_LEAD_TAG, isLeadVisit, visitTargetName } from "../../visits/visits.utils";
import { formatShortDate } from "../../../utils/date.utils";
import { changeComplaintStatus } from "../../complaints/api/complaintApi";
import { setServiceStatus } from "../../services/api/serviceApi";
import { arriveAtVisit } from "../../visits/api/visitApi";
import { SERVICE_STATUS } from "../../services/services.utils";
import { locationProblem, runWithFix } from "../fieldActions";
import { FIXES, confirmDone, showProblem } from "../../../feedback/feedback";
import { messageFromError } from "../../../utils/apiError.utils";
import { SCREENS } from "../../../constants/screens.constants";
import { t } from "../../../i18n";
import { colors, spacing } from "../../../theme";

/**
 * My Work (2026-12-08, tap-only app): every job assigned to me as one big
 * card — who (the customer), a phone to call them, a map for directions, and
 * three picture buttons in order: On the way (vehicle) → Working (tool) →
 * Done (tick). Done opens the camera; the photo goes with it. Nothing to
 * type. Which buttons a job has is field.utils.js's (the server's own steps).
 *
 * 2026-12-11 (app B3): a complaint or a service also has "Details" — the
 * full screen (what the customer said, photos, a note, send back; a
 * service's subtasks).
 */
const STEP_LOOK = {
  [JOB_STEPS.ON_THE_WAY]: { icon: "car", color: "#1565c0", label: () => t("On the way") },
  [JOB_STEPS.WORKING]: { icon: "construct", color: "#e8710a", label: () => t("Working") },
  [JOB_STEPS.DONE]: { icon: "checkmark-circle", color: "#1d8343", label: () => t("Done") },
};
const STEP_INDEX = { [JOB_STEPS.ON_THE_WAY]: 1, [JOB_STEPS.WORKING]: 2, [JOB_STEPS.DONE]: 3 };

function MyWorkScreen({ navigation, route }) {
  const user = useSessionStore((state) => state.user);
  const work = useServerData(() => loadMyWork(user?._id), { initialData: { jobs: [], doneVisits: [] }, deps: [user?._id] });
  const jobs = { ...work, data: work.data.jobs };
  const doneVisits = work.data.doneVisits || [];
  const { refetch } = work;
  const [busyKey, setBusyKey] = useState(null);
  // "On the way" to a site visit is not recorded on the server — remembered here for the screen.
  const [onTheWay, setOnTheWay] = useState({});

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch])
  );

  async function act(job, step) {
    const key = `${job.key}-${step}`;

    if (step === JOB_STEPS.DONE && job.kind !== JOB_KINDS.SERVICE) {
      navigation.navigate(SCREENS.JOB_PHOTO, { job: { kind: job.kind, id: job.id, title: job.title, arrived: job.stepIndex >= 2 } });
      return;
    }

    if (job.kind === JOB_KINDS.VISIT && step === JOB_STEPS.ON_THE_WAY) {
      setOnTheWay((current) => ({ ...current, [job.key]: true }));
      if (job.mapUrl) Linking.openURL(job.mapUrl).catch(() => {});
      return;
    }

    setBusyKey(key);
    try {
      if (job.kind === JOB_KINDS.COMPLAINT) {
        await changeComplaintStatus(job.id, step);
        confirmDone(step === JOB_STEPS.ON_THE_WAY ? t("On the way") : t("Work started"));
      } else if (job.kind === JOB_KINDS.VISIT && step === JOB_STEPS.WORKING) {
        await runWithFix((coords) => arriveAtVisit(job.id, coords));
        confirmDone(t("Reached the site"), { spoken: t("You have reached the site") });
      } else if (job.kind === JOB_KINDS.SERVICE) {
        await setServiceStatus(job.id, SERVICE_STATUS.COMPLETED);
        confirmDone(t("Job done"), { spoken: t("Your job is done") });
      }
      await refetch();
    } catch (error) {
      const problem = await locationProblem(error, () => act(job, step));
      showProblem(problem || { message: messageFromError(error), fix: FIXES.retry(() => act(job, step)) });
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <Screen onRefresh={refetch} refreshing={jobs.isRefreshing} testID="my-work-screen">
      {/* As a tab (2026-12-11, redesign B1) there is no back arrow — the tab bar is the way out. */}
      <FieldHeader icon="clipboard" title={t("My Work")} color="#1565c0" onBack={route?.params?.asTab ? undefined : () => navigation.goBack()} />

      {jobs.isLoading ? <ActivityIndicator size="large" color={colors.brandNavy} style={styles.loading} /> : null}

      {!jobs.isLoading && jobs.error ? (
        <Pressable onPress={refetch} style={styles.empty} accessibilityRole="button" testID="my-work-error">
          <Ionicons name="cloud-offline" size={72} color={colors.danger} />
          <Text style={styles.emptyText}>{messageFromError(jobs.error)}</Text>
          <Ionicons name="refresh" size={40} color={colors.brandNavy} />
        </Pressable>
      ) : null}

      {!jobs.isLoading && !jobs.error && jobs.data.length === 0 ? (
        <View style={styles.empty} testID="my-work-empty">
          <Ionicons name="happy" size={96} color={colors.brandGreen} />
          <Text style={styles.emptyText}>{t("No work right now")}</Text>
        </View>
      ) : null}

      {jobs.data.map((job) => (
        <JobCard
          key={job.key}
          job={{ ...job, stepIndex: Math.max(job.stepIndex, onTheWay[job.key] ? 1 : 0) }}
          busyKey={busyKey}
          onStep={(step) => act(job, step)}
          onSurvey={job.kind === JOB_KINDS.VISIT && job.stepIndex >= 2 && surveyTargetOfVisit(job.raw) ? () => openSurvey(job.raw) : undefined}
          onDetails={detailsFor(job)}
        />
      ))}

      {doneVisits.length > 0 ? (
        <View testID="my-work-done-visits">
          <Text style={styles.doneHeading}>{t("Visits done — fill the site survey")}</Text>
          {doneVisits.map((visit) => (
            <View key={visit._id} style={[styles.card, styles.doneCard]} testID={`done-visit-${visit._id}`}>
              <View style={styles.cardTop}>
                <Ionicons name="checkmark-circle" size={36} color="#1d8343" />
                <View style={styles.who}>
                  <Text style={styles.title} numberOfLines={2}>
                    {visitTargetName(visit) || t("Site visit")}
                  </Text>
                  <Text style={styles.detail} numberOfLines={1}>
                    {[isLeadVisit(visit) ? t(NEW_LEAD_TAG) : null, t("Done {time}", { time: formatShortDate(visit.completion.at) })].filter(Boolean).join(" · ")}
                  </Text>
                </View>
              </View>
              {surveyTargetOfVisit(visit) ? <SurveyButton onPress={() => openSurvey(visit)} testID={`done-visit-survey-${visit._id}`} /> : null}
            </View>
          ))}
        </View>
      ) : null}
    </Screen>
  );

  function detailsFor(job) {
    if (job.kind === JOB_KINDS.COMPLAINT) return () => navigation.navigate(SCREENS.COMPLAINT_DETAIL, { ticketId: job.id });
    if (job.kind === JOB_KINDS.SERVICE) return () => navigation.navigate(SCREENS.SERVICE_DETAIL, { serviceId: job.id });
    return undefined;
  }

  function openSurvey(visit) {
    navigation.navigate(SCREENS.SITE_SURVEY, { visitId: visit._id, ...surveyTargetOfVisit(visit) });
  }
}

/** The big "Site survey" button on a visit (2026-12-11). */
function SurveyButton({ onPress, testID }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t("Fill site survey")}
      style={({ pressed }) => [styles.survey, pressed && styles.pressed]}
      testID={testID}
    >
      <Ionicons name="clipboard" size={34} color={colors.textOnBrand} />
      <Text style={styles.contactText}>{t("Fill site survey")}</Text>
    </Pressable>
  );
}

function JobCard({ job, busyKey, onStep, onSurvey, onDetails }) {
  const kindIcon = job.kind === JOB_KINDS.COMPLAINT ? "build" : job.kind === JOB_KINDS.VISIT ? "home" : "list";

  return (
    <View style={styles.card} testID={`job-${job.key}`}>
      <View style={styles.cardTop}>
        <Ionicons name={kindIcon} size={36} color={colors.brandNavy} />
        <View style={styles.who}>
          <Text style={styles.title} numberOfLines={2}>
            {job.title}
          </Text>
          {job.isLead ? (
            <Text style={styles.leadTag} testID={`job-lead-${job.key}`}>
              {t(NEW_LEAD_TAG)}
            </Text>
          ) : null}
          {job.detail ? (
            <Text style={styles.detail} numberOfLines={2}>
              {job.detail}
            </Text>
          ) : null}
        </View>
      </View>

      {job.phone || job.mapUrl ? (
        <View style={styles.contactRow}>
          {job.phone ? (
            <Pressable
              onPress={() => Linking.openURL(telUrl(job.phone))}
              accessibilityRole="button"
              accessibilityLabel={t("Call")}
              style={[styles.contact, styles.call]}
              testID={`job-call-${job.key}`}
            >
              <Ionicons name="call" size={36} color={colors.textOnBrand} />
              <Text style={styles.contactText}>{t("Call")}</Text>
            </Pressable>
          ) : null}
          {job.mapUrl ? (
            <Pressable
              onPress={() => Linking.openURL(job.mapUrl)}
              accessibilityRole="button"
              accessibilityLabel={t("Map")}
              style={[styles.contact, styles.map]}
              testID={`job-map-${job.key}`}
            >
              <Ionicons name="navigate" size={36} color={colors.textOnBrand} />
              <Text style={styles.contactText}>{t("Map")}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <View style={styles.steps}>
        {job.steps.map((step) => {
          const look = STEP_LOOK[step];
          const reached = job.stepIndex >= STEP_INDEX[step];
          const busy = busyKey === `${job.key}-${step}`;
          // Forward only: a step already reached is shown done and cannot be pressed again.
          const disabled = reached || busyKey !== null;

          return (
            <Pressable
              key={step}
              onPress={() => onStep(step)}
              disabled={disabled}
              accessibilityRole="button"
              accessibilityLabel={look.label()}
              accessibilityState={{ disabled, selected: reached }}
              style={({ pressed }) => [
                styles.step,
                { borderColor: look.color },
                reached && { backgroundColor: look.color },
                pressed && styles.pressed,
                !reached && busyKey !== null && !busy && styles.dim,
              ]}
              testID={`job-step-${step}-${job.key}`}
            >
              {busy ? <ActivityIndicator size="large" color={look.color} /> : <Ionicons name={look.icon} size={40} color={reached ? colors.textOnBrand : look.color} />}
              <Text style={[styles.stepText, { color: reached ? colors.textOnBrand : colors.textPrimary }]} numberOfLines={2}>
                {look.label()}
              </Text>
              {reached ? (
                <View style={styles.reached}>
                  <Ionicons name="checkmark-circle" size={22} color="#ffffff" />
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>

      {onSurvey ? <SurveyButton onPress={onSurvey} testID={`job-survey-${job.key}`} /> : null}
      {onDetails ? (
        <Pressable
          onPress={onDetails}
          accessibilityRole="button"
          accessibilityLabel={t("Details")}
          style={({ pressed }) => [styles.details, pressed && styles.pressed]}
          testID={`job-details-${job.key}`}
        >
          <Ionicons name="document-text" size={30} color={colors.brandNavy} />
          <Text style={styles.detailsText}>{t("Details")}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  details: { minHeight: 60, borderRadius: 16, borderWidth: 2, borderColor: colors.brandNavy, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm },
  detailsText: { fontSize: 20, fontWeight: "800", color: colors.brandNavy },
  survey: { minHeight: 64, borderRadius: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, backgroundColor: colors.brandNavy },
  doneHeading: { fontSize: 20, fontWeight: "800", color: colors.textPrimary, marginTop: spacing.md, marginBottom: spacing.md },
  doneCard: { borderColor: "#1d8343" },
  leadTag: { alignSelf: "flex-start", fontSize: 14, fontWeight: "800", color: "#1565c0", backgroundColor: "#e3f2fd", borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2, marginTop: 4 },
  loading: { marginTop: spacing.xxl },
  empty: { alignItems: "center", gap: spacing.lg, paddingVertical: spacing.xxxl },
  emptyText: { fontSize: 22, fontWeight: "700", color: colors.textPrimary, textAlign: "center" },
  card: {
    backgroundColor: colors.card,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: colors.inputBorder,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    gap: spacing.md,
  },
  cardTop: { flexDirection: "row", gap: spacing.md, alignItems: "center" },
  who: { flex: 1 },
  title: { fontSize: 22, fontWeight: "800", color: colors.textPrimary },
  detail: { fontSize: 16, color: colors.textSecondary, marginTop: 2 },
  contactRow: { flexDirection: "row", gap: spacing.md },
  contact: { flex: 1, minHeight: 64, borderRadius: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm },
  call: { backgroundColor: "#1d8343" },
  map: { backgroundColor: "#1565c0" },
  contactText: { fontSize: 20, fontWeight: "800", color: colors.textOnBrand },
  steps: { flexDirection: "row", gap: spacing.sm },
  step: {
    flex: 1,
    minHeight: 104,
    borderWidth: 3,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    padding: 4,
    gap: 4,
    backgroundColor: colors.card,
  },
  stepText: { fontSize: 15, fontWeight: "800", textAlign: "center" },
  reached: { position: "absolute", top: 4, right: 4 },
  pressed: { opacity: 0.8 },
  dim: { opacity: 0.5 },
});

export default MyWorkScreen;
