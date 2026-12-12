import { useCallback, useState } from "react";
import { Linking } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import EmptyState from "../../../components/EmptyState";
import ErrorState from "../../../components/ErrorState";
import ConfirmSheet from "../../../components/ConfirmSheet";
import { GenericSkeletonRow } from "../../../components/Skeleton";
import JobCard from "../components/JobCard";
import useServerData from "../../../hooks/useServerData";
import useSessionStore from "../../../store/sessionStore";
import { JOB_KINDS, JOB_STEPS, loadMyWork } from "../field.utils";
import { surveyTargetOfVisit } from "../../survey/survey.utils";
import { changeComplaintStatus } from "../../complaints/api/complaintApi";
import { setServiceStatus } from "../../services/api/serviceApi";
import { arriveAtVisit } from "../../visits/api/visitApi";
import { SERVICE_STATUS } from "../../services/services.utils";
import { locationProblem, runWithFix } from "../fieldActions";
import { FIXES, confirmDone, showProblem } from "../../../feedback/feedback";
import { messageFromError } from "../../../utils/apiError.utils";
import { SCREENS } from "../../../constants/screens.constants";
import { t } from "../../../i18n";

/**
 * One job, opened from the Work list (review 12 Dec). Everything that used to
 * sit on the list card — Call, Map, On the way, Working — and "Mark done",
 * which asks first. The steps send exactly what they sent from the list:
 * a complaint's status, a visit's arrival with the phone's position, a
 * service completed; Done on a complaint or a visit still opens the camera.
 *
 * Params: `{ jobKey }` — the job is read fresh from the server, so a step
 * taken elsewhere shows here.
 */
function FieldJobScreen({ navigation, route }) {
  const user = useSessionStore((state) => state.user);
  const jobKey = route?.params?.jobKey;
  const work = useServerData(() => loadMyWork(user?._id), { initialData: null, deps: [user?._id] });
  const { refetch } = work;
  const [busyKey, setBusyKey] = useState(null);
  const [asking, setAsking] = useState(false);
  // "On the way" to a site visit is not recorded on the server — remembered here for the screen.
  const [onTheWay, setOnTheWay] = useState(false);

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch])
  );

  const found = work.data?.jobs.find((one) => one.key === jobKey) || null;
  const job = found ? { ...found, stepIndex: Math.max(found.stepIndex, onTheWay ? 1 : 0) } : null;

  async function act(step) {
    const key = `${job.key}-${step}`;

    if (step === JOB_STEPS.DONE && job.kind !== JOB_KINDS.SERVICE) {
      navigation.navigate(SCREENS.JOB_PHOTO, { job: { kind: job.kind, id: job.id, title: job.title, arrived: job.stepIndex >= 2 } });
      return;
    }

    if (job.kind === JOB_KINDS.VISIT && step === JOB_STEPS.ON_THE_WAY) {
      setOnTheWay(true);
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
        navigation.goBack();
        return;
      }
      await refetch();
    } catch (error) {
      const problem = await locationProblem(error, () => act(step));
      showProblem(problem || { message: messageFromError(error), fix: FIXES.retry(() => act(step)) });
    } finally {
      setBusyKey(null);
    }
  }

  function markDone() {
    setAsking(false);
    act(JOB_STEPS.DONE);
  }

  function detailsFor() {
    if (job.kind === JOB_KINDS.COMPLAINT) return () => navigation.navigate(SCREENS.COMPLAINT_DETAIL, { ticketId: job.id });
    if (job.kind === JOB_KINDS.SERVICE) return () => navigation.navigate(SCREENS.SERVICE_DETAIL, { serviceId: job.id });
    return undefined;
  }

  const survey = job && job.kind === JOB_KINDS.VISIT && job.stepIndex >= 2 && surveyTargetOfVisit(job.raw);

  return (
    <Screen onRefresh={refetch} testID="field-job-screen">
      <ScreenHeader title={job ? job.title : t("Job")} onBack={() => navigation.goBack()} />

      {work.isLoading && !work.data ? <GenericSkeletonRow /> : null}
      {work.error && !work.data ? <ErrorState message={messageFromError(work.error)} onRetry={refetch} testID="field-job-error" /> : null}
      {work.data && !job ? <EmptyState icon="checkmark-done-outline" text={t("This job is no longer on your list")} testID="field-job-gone" /> : null}

      {job ? (
        <JobCard
          job={job}
          busyKey={busyKey}
          onStep={act}
          onMarkDone={() => setAsking(true)}
          onSurvey={survey ? () => navigation.navigate(SCREENS.SITE_SURVEY, { visitId: job.raw._id, ...surveyTargetOfVisit(job.raw) }) : undefined}
          onDetails={detailsFor()}
        />
      ) : null}

      <ConfirmSheet
        visible={asking}
        title={t("Mark this job done?")}
        lines={[job?.title, job && job.kind !== JOB_KINDS.SERVICE ? t("Next: a photo of the finished work") : null]}
        confirmTitle={t("Mark done")}
        onConfirm={markDone}
        onCancel={() => setAsking(false)}
        testID="job-done-confirm"
      />
    </Screen>
  );
}

export default FieldJobScreen;
