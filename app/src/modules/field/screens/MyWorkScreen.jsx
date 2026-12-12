import { useCallback } from "react";
import { StyleSheet, Text } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Chip from "../../../components/Chip";
import ListGroup from "../../../components/ListGroup";
import ListRow from "../../../components/ListRow";
import EmptyState from "../../../components/EmptyState";
import ErrorState from "../../../components/ErrorState";
import { GenericSkeletonRow } from "../../../components/Skeleton";
import { KIND_LOOK, jobChip } from "../components/JobCard";
import useServerData from "../../../hooks/useServerData";
import useSessionStore from "../../../store/sessionStore";
import useMyPermissions, { can, canAny } from "../../../hooks/useMyPermissions";
import { JOB_KINDS, loadMyWork } from "../field.utils";
import { surveyTargetOfVisit } from "../../survey/survey.utils";
import { NEW_LEAD_TAG, isLeadVisit, visitTargetName } from "../../visits/visits.utils";
import { canAddComplaint } from "../../complaints/complaints.utils";
import { formatShortDate } from "../../../utils/date.utils";
import { messageFromError } from "../../../utils/apiError.utils";
import { SCREENS } from "../../../constants/screens.constants";
import { fieldWorkExtras } from "../../../navigation/tabs.config";
import { t } from "../../../i18n";
import { colors, typography } from "../../../theme";

/**
 * Work (2026-12-12, app redesign v2) — the field app's Work tab, also opened
 * from Home. Every job assigned to me as a row: what and where, a status
 * chip and a chevron (review 12 Dec: no big "Done" button on the list, so
 * nothing is finished by a stray tap). The row opens the job's own screen
 * (FieldJobScreen) — Call, Map, the steps, and "Mark done" with a confirm.
 *
 * Under the jobs, the work screens this person may open (complaints,
 * services, AMC, customers, a new complaint) as list rows — they used to be
 * tiles on Me.
 */
function MyWorkScreen({ navigation, route }) {
  const user = useSessionStore((state) => state.user);
  const { permissions } = useMyPermissions();
  const work = useServerData(() => loadMyWork(user?._id), { initialData: { jobs: [], doneVisits: [] }, deps: [user?._id] });
  const jobs = { ...work, data: work.data.jobs };
  const doneVisits = work.data.doneVisits || [];
  const { refetch } = work;
  const isComplaintAssigner = canAny(permissions, "complaints", ["assign", "view_all"]);

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch])
  );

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

      {jobs.data.length > 0 ? (
        <ListGroup testID="my-work-jobs">
          {jobs.data.map((job) => {
            const chip = jobChip(job);
            const kind = KIND_LOOK[job.kind] || KIND_LOOK[JOB_KINDS.SERVICE];

            return (
              <ListRow
                key={job.key}
                icon={kind.icon}
                title={job.title}
                subtitle={[job.kind === JOB_KINDS.VISIT && job.isLead ? t(NEW_LEAD_TAG) : null, job.detail || kind.label()].filter(Boolean).join(" · ")}
                right={<Chip label={chip.label} tone={chip.tone} testID={`job-chip-${job.key}`} />}
                onPress={() => navigation.navigate(SCREENS.FIELD_JOB, { jobKey: job.key })}
                testID={`job-row-${job.key}`}
              />
            );
          })}
        </ListGroup>
      ) : null}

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

  function openSurvey(visit) {
    navigation.navigate(SCREENS.SITE_SURVEY, { visitId: visit._id, ...surveyTargetOfVisit(visit) });
  }
}

const styles = StyleSheet.create({
  rowAction: { ...typography.small, color: colors.brandNavy, fontWeight: "600" },
});

export default MyWorkScreen;
