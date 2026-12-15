import { useRef, useState } from "react";
import TapCamera from "../components/TapCamera";
import { JOB_KINDS } from "../field.utils";
import { addComplaintPhoto, changeComplaintStatus } from "../../complaints/api/complaintApi";
import { addVisitPhoto, arriveAtVisit, completeVisit } from "../../visits/api/visitApi";
import { getFreshFix } from "../../visits/visits.utils";
import { locationProblem } from "../fieldActions";
import { FIXES, confirmDone, showProblem } from "../../../feedback/feedback";
import { messageFromError } from "../../../utils/apiError.utils";
import { useRequestKeys } from "../../../api/sendOnce";
import { t } from "../../../i18n";

/**
 * "Done" on a job (2026-12-08, tap-only app): the camera opens, one tap
 * takes the photo, and the job is finished with it —
 *
 *   complaint  photo → status "resolved"
 *   site visit (arrive first if not yet) → site photo → "visit done"; the
 *              server checks the phone is at the site each time, as before
 *
 * A step that already went through is not repeated when "Try again" is
 * pressed after a later step failed (no duplicate photos).
 */
function JobPhotoScreen({ navigation, route }) {
  const { job } = route.params;
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);
  const completed = useRef({ arrived: Boolean(job.arrived), photo: false });
  // One ID per step of this photo: each step retries by itself, never twice.
  const { keyFor } = useRequestKeys();

  async function finish(photo) {
    setBusy(true);

    try {
      if (job.kind === JOB_KINDS.COMPLAINT) {
        if (!completed.current.photo) {
          setStatus(t("Sending photo…"));
          await addComplaintPhoto(job.id, photo.uri, { requestKey: keyFor(`photo:${photo.uri}`) });
          completed.current.photo = true;
        }
        setStatus(t("Finishing the job…"));
        await changeComplaintStatus(job.id, "resolved", undefined, { requestKey: keyFor(`resolved:${photo.uri}`) });
      } else if (job.kind === JOB_KINDS.VISIT) {
        setStatus(t("Finding your location…"));
        const coords = await getFreshFix();
        if (!completed.current.arrived) {
          await arriveAtVisit(job.id, coords, { requestKey: keyFor(`arrive:${photo.uri}`) });
          completed.current.arrived = true;
        }
        if (!completed.current.photo) {
          setStatus(t("Sending photo…"));
          await addVisitPhoto(job.id, { coords, photoUri: photo.uri, capturedAt: new Date().toISOString() }, { requestKey: keyFor(`photo:${photo.uri}`) });
          completed.current.photo = true;
        }
        setStatus(t("Finishing the job…"));
        await completeVisit(job.id, { coords, notes: "" }, { requestKey: keyFor(`complete:${photo.uri}`) });
      }

      // Past the job screen too: a finished job is off the list, and that
      // screen would only say "This job is no longer on your list".
      navigation.pop(2);
      confirmDone(t("Job done"), { spoken: t("Your job is done"), afterLeaving: true });
    } catch (error) {
      setBusy(false);
      setStatus(null);
      const problem = await locationProblem(error, () => finish(photo));
      showProblem(problem || { message: messageFromError(error), fix: FIXES.retry(() => finish(photo)) });
    }
  }

  return (
    <TapCamera
      facing="back"
      title={t("Photo of the work")}
      icon="checkmark-circle"
      status={status}
      busy={busy}
      onPhoto={finish}
      onClose={() => navigation.goBack()}
      testID="job-photo-screen"
    />
  );
}

export default JobPhotoScreen;
