import { useCallback, useState } from "react";
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import Chip from "../../../components/Chip";
import Button from "../../../components/Button";
import SectionTitle from "../../../components/SectionTitle";
import ListGroup from "../../../components/ListGroup";
import ListRow from "../../../components/ListRow";
import EmptyState from "../../../components/EmptyState";
import ErrorState from "../../../components/ErrorState";
import { GenericSkeletonRow } from "../../../components/Skeleton";
import useServerData from "../../../hooks/useServerData";
import useSessionStore from "../../../store/sessionStore";
import useMyPermissions, { can, canAny } from "../../../hooks/useMyPermissions";
import { JOB_KINDS, JOB_STEPS, loadMyWork, telUrl } from "../field.utils";
import { surveyTargetOfVisit } from "../../survey/survey.utils";
import { NEW_LEAD_TAG, isLeadVisit, visitTargetName } from "../../visits/visits.utils";
import { canAddComplaint } from "../../complaints/complaints.utils";
import { formatShortDate } from "../../../utils/date.utils";
import { changeComplaintStatus } from "../../complaints/api/complaintApi";
import { setServiceStatus } from "../../services/api/serviceApi";
import { arriveAtVisit } from "../../visits/api/visitApi";
import { SERVICE_STATUS } from "../../services/services.utils";
import { locationProblem, runWithFix } from "../fieldActions";
import { FIXES, confirmDone, showProblem } from "../../../feedback/feedback";
import { messageFromError } from "../../../utils/apiError.utils";
import { SCREENS } from "../../../constants/screens.constants";
import { fieldWorkExtras } from "../../../navigation/tabs.config";
import { t } from "../../../i18n";
import { colors, layout, radius, spacing, typography } from "../../../theme";
import { TONES } from "../../../theme/tones";

/**
 * Work (2026-12-12, app redesign v2) — the field app's Work tab, also opened
 * from Home. Every job assigned to me as one clean card: what and where, a
 * Call and a Map button, and the steps in order — On the way → Working →
 * Done (Done opens the camera; the photo goes with it). A step already
 * reached shows as done and cannot be pressed again; the next step is the
 * one navy button. Which steps a job has is field.utils.js's (the server's
 * own steps) — unchanged.
 *
 * Under the jobs, the work screens this person may open (complaints,
 * services, AMC, customers, a new complaint) as list rows — they used to be
 * tiles on Me.
 */
const STEP_LOOK = {
  [JOB_STEPS.ON_THE_WAY]: { icon: "car-outline", label: () => t("On the way") },
  [JOB_STEPS.WORKING]: { icon: "construct-outline", label: () => t("Working") },
  [JOB_STEPS.DONE]: { icon: "checkmark-circle-outline", label: () => t("Done") },
};
const STEP_INDEX = { [JOB_STEPS.ON_THE_WAY]: 1, [JOB_STEPS.WORKING]: 2, [JOB_STEPS.DONE]: 3 };
const KIND_LOOK = {
  [JOB_KINDS.COMPLAINT]: { icon: "construct-outline", label: () => t("Complaint") },
  [JOB_KINDS.VISIT]: { icon: "home-outline", label: () => t("Site visit") },
  [JOB_KINDS.SERVICE]: { icon: "list-outline", label: () => t("Service") },
};

function MyWorkScreen({ navigation, route }) {
  const user = useSessionStore((state) => state.user);
  const { permissions } = useMyPermissions();
  const work = useServerData(() => loadMyWork(user?._id), { initialData: { jobs: [], doneVisits: [] }, deps: [user?._id] });
  const jobs = { ...work, data: work.data.jobs };
  const doneVisits = work.data.doneVisits || [];
  const { refetch } = work;
  const [busyKey, setBusyKey] = useState(null);
  // "On the way" to a site visit is not recorded on the server — remembered here for the screen.
  const [onTheWay, setOnTheWay] = useState({});
  const isComplaintAssigner = canAny(permissions, "complaints", ["assign", "view_all"]);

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

  const go = (screen) => () => navigation.navigate(screen);

  return (
    <Screen onRefresh={refetch} refreshing={jobs.isRefreshing} testID="my-work-screen">
      {/* As a tab there is no back arrow — the tab bar is the way out. */}
      <ScreenHeader title={route?.params?.asTab ? t("Work") : t("My work")} subtitle={t("Jobs assigned to you")} onBack={route?.params?.asTab ? undefined : () => navigation.goBack()} />

      {jobs.isLoading ? (
        <>
          <GenericSkeletonRow />
          <GenericSkeletonRow />
        </>
      ) : null}

      {!jobs.isLoading && jobs.error ? <ErrorState message={messageFromError(jobs.error)} onRetry={refetch} testID="my-work-error" /> : null}

      {!jobs.isLoading && !jobs.error && jobs.data.length === 0 ? (
        <EmptyState icon="checkmark-done-outline" text={t("No work right now")} testID="my-work-empty" />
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
        <ListGroup title={t("Visits done — fill the site survey")} testID="my-work-done-visits">
          {doneVisits.map((visit) => (
            <ListRow
              key={visit._id}
              icon="clipboard-outline"
              title={visitTargetName(visit) || t("Site visit")}
              subtitle={[isLeadVisit(visit) ? t(NEW_LEAD_TAG) : null, t("Done {time}", { time: formatShortDate(visit.completion.at) })].filter(Boolean).join(" · ")}
              onPress={surveyTargetOfVisit(visit) ? () => openSurvey(visit) : undefined}
              right={surveyTargetOfVisit(visit) ? <Text style={styles.rowAction} testID={`done-visit-survey-${visit._id}`}>{t("Fill site survey")}</Text> : null}
              testID={`done-visit-${visit._id}`}
            />
          ))}
        </ListGroup>
      ) : null}

      <ListGroup title={t("More work")} testID="my-work-more">
        {/* 2026-12-12: a sales associate's leads, an accountant's money — they were tabs. */}
        {fieldWorkExtras(user?.role, permissions).map((item) => (
          <ListRow key={item.key} icon={item.icon} title={t(item.label)} onPress={() => navigation.navigate(item.screen, item.params)} testID={`work-row-${item.key}`} />
        ))}
        {permissions !== null ? (
          <ListRow icon="alert-circle-outline" title={isComplaintAssigner ? t("Complaints") : t("My complaints")} onPress={go(SCREENS.COMPLAINTS)} testID="me-tile-complaints" />
        ) : null}
        {can(permissions, "services", "view") ? <ListRow icon="list-outline" title={t("My services")} onPress={go(SCREENS.SERVICES)} testID="me-tile-services" /> : null}
        {can(permissions, "amc", "view") ? <ListRow icon="shield-checkmark-outline" title={t("AMC")} onPress={go(SCREENS.AMC_LIST)} testID="me-tile-amc" /> : null}
        {can(permissions, "customers", "view") ? <ListRow icon="business-outline" title={t("Customers")} onPress={go(SCREENS.CUSTOMERS)} testID="me-tile-customers" /> : null}
        {canAddComplaint(user) ? <ListRow icon="add-circle-outline" title={t("New complaint")} onPress={go(SCREENS.NEW_COMPLAINT)} testID="me-tile-complaint" /> : null}
      </ListGroup>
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

function JobCard({ job, busyKey, onStep, onSurvey, onDetails }) {
  const kind = KIND_LOOK[job.kind] || KIND_LOOK[JOB_KINDS.SERVICE];
  const nextStep = job.steps.find((step) => job.stepIndex < STEP_INDEX[step]);

  return (
    <Card testID={`job-${job.key}`}>
      <View style={styles.top}>
        <View style={styles.kindIcon}>
          <Ionicons name={kind.icon} size={20} color={colors.brandNavy} />
        </View>
        <View style={styles.who}>
          <Text style={styles.title} numberOfLines={2}>
            {job.title}
          </Text>
          {job.detail ? (
            <Text style={styles.detail} numberOfLines={2}>
              {job.detail}
            </Text>
          ) : null}
          <View style={styles.chips}>
            <Chip label={kind.label()} tone="neutral" />
            {job.isLead ? <Chip label={t(NEW_LEAD_TAG)} tone="info" testID={`job-lead-${job.key}`} /> : null}
          </View>
        </View>
      </View>

      {job.phone || job.mapUrl ? (
        <View style={styles.contactRow}>
          {job.phone ? (
            <Button title={t("Call")} icon="call-outline" variant="secondary" onPress={() => Linking.openURL(telUrl(job.phone))} style={styles.flex} testID={`job-call-${job.key}`} />
          ) : null}
          {job.mapUrl ? (
            <Button title={t("Map")} icon="navigate-outline" variant="secondary" onPress={() => Linking.openURL(job.mapUrl)} style={styles.flex} testID={`job-map-${job.key}`} />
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
          const isNext = step === nextStep;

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
                isNext && styles.stepNext,
                reached && styles.stepReached,
                pressed && styles.pressed,
                !reached && busyKey !== null && !busy && styles.dim,
              ]}
              testID={`job-step-${step}-${job.key}`}
            >
              {busy ? (
                <ActivityIndicator size="small" color={isNext ? colors.textOnBrand : colors.brandNavy} />
              ) : (
                <Ionicons name={reached ? "checkmark-circle" : look.icon} size={20} color={reached ? TONES.success.fg : isNext ? colors.textOnBrand : colors.brandNavy} />
              )}
              <Text style={[styles.stepText, isNext && styles.stepTextNext, reached && styles.stepTextReached]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                {look.label()}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {onSurvey || onDetails ? (
        <View style={styles.contactRow}>
          {onSurvey ? <Button title={t("Fill site survey")} icon="clipboard-outline" variant="secondary" onPress={onSurvey} style={styles.flex} testID={`job-survey-${job.key}`} /> : null}
          {onDetails ? <Button title={t("Details")} icon="document-text-outline" variant="ghost" onPress={onDetails} style={styles.flex} testID={`job-details-${job.key}`} /> : null}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", gap: spacing.md, alignItems: "flex-start" },
  kindIcon: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.navyTint, alignItems: "center", justifyContent: "center" },
  who: { flex: 1 },
  title: { ...typography.heading },
  detail: { ...typography.small, marginTop: 2 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs, marginTop: spacing.sm },
  contactRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
  flex: { flex: 1 },
  steps: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
  step: {
    flex: 1,
    minHeight: layout.minTap,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: spacing.xs,
  },
  stepNext: { backgroundColor: colors.action, borderColor: colors.action },
  stepReached: { backgroundColor: colors.page, borderColor: colors.cardBorder },
  stepText: { ...typography.small, color: colors.brandNavy, fontWeight: "600", flexShrink: 1 },
  stepTextNext: { color: colors.textOnBrand },
  stepTextReached: { color: colors.textSecondary },
  rowAction: { ...typography.small, color: colors.brandNavy, fontWeight: "600" },
  pressed: { opacity: 0.85 },
  dim: { opacity: 0.5 },
});

export default MyWorkScreen;
