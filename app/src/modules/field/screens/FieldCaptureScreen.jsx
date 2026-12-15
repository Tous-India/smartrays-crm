import { useEffect, useRef, useState } from "react";
import TapCamera from "../components/TapCamera";
import useIsOnline from "../../../hooks/useIsOnline";
import useLocationFix, { FIX_STATUS } from "../../attendance/hooks/useLocationFix";
import { checkIn, checkOut } from "../../attendance/api/attendanceApi";
import { formatAccuracy } from "../../attendance/attendance.utils";
import { checkFace, faceCheckOf } from "../../attendance/faceCheck";
import { LOCATION_FIX_MAX_WAIT_MS } from "../../../constants/attendance.constants";
import { CAPTURE_MODES } from "../../../constants/screens.constants";
import { FIXES, confirmDone, showProblem } from "../../../feedback/feedback";
import { messageFromError } from "../../../utils/apiError.utils";
import { useRequestKeys } from "../../../api/sendOnce";
import { t } from "../../../i18n";

/**
 * Check In / Check Out for field staff (2026-12-08, tap-only app): the camera
 * fills the screen, the location is found by itself while the person lines
 * up the photo, and ONE tap on the round button sends both. Then a big green
 * tick and "आपका चेक-इन हो गया" — or a red sign with the one button that
 * fixes what went wrong (turn on location, allow it, try again).
 *
 * The rules are the server's, unchanged: a live photo and a location, both
 * required; it refuses what it refuses, and its words are shown (in Hindi).
 * A poor GPS fix is tried once more by itself; if still poor it is sent and
 * the server decides — the person is never asked to judge an accuracy figure.
 *
 * Indoors (2026-12-10): the hook looks for up to 45 s with the fused provider
 * and keeps improving a fix; a still-poor fix at the end is sent as it is.
 * Each failure has its own reason and the one button that fixes it, and
 * coming back from the phone's settings looks again by itself.
 */
const COPY = {
  [CAPTURE_MODES.CHECK_IN]: { title: () => t("Check In"), icon: "finger-print", done: () => t("Check In done"), spoken: () => t("Your check-in is done") },
  [CAPTURE_MODES.CHECK_OUT]: { title: () => t("Check Out"), icon: "log-out-outline", done: () => t("Check Out done"), spoken: () => t("Your check-out is done") },
};

const MAX_SECONDS = Math.round(LOCATION_FIX_MAX_WAIT_MS / 1000);

/** The reason, and the one button, for each way the look can fail. */
function locationProblem(fixStatus, requestFix) {
  switch (fixStatus) {
    case FIX_STATUS.DENIED:
      return { message: t("Allow location to Check In."), fix: { ...FIXES.retry(requestFix), label: t("Allow location"), icon: "location" } };
    case FIX_STATUS.BLOCKED:
      return { message: t("Location is not allowed for Smartrays."), fix: FIXES.settings() };
    case FIX_STATUS.UNAVAILABLE:
      return { message: t("Location is off. Turn it on."), fix: FIXES.location() };
    case FIX_STATUS.ACCURACY_OFF:
      return { message: t("Google Location Accuracy is off. Turn it on to check in indoors."), fix: FIXES.accuracy() };
    case FIX_STATUS.TIMEOUT:
      return { message: t("Location not found. Move near a window or door and try again."), fix: FIXES.retry(requestFix) };
    default:
      return null;
  }
}

function FieldCaptureScreen({ navigation, route }) {
  const mode = route.params?.mode || CAPTURE_MODES.CHECK_IN;
  const copy = COPY[mode];
  const isOnline = useIsOnline();
  const location = useLocationFix({ auto: true });
  const { status: fixStatus, coords, request: requestFix, acceptPoorFix } = location;
  const [photo, setPhoto] = useState(null);
  const [isSending, setIsSending] = useState(false);
  const sentFor = useRef(null);
  // One ID per photo: a retry of the same photo can never check in twice.
  const { keyFor } = useRequestKeys();

  async function send(currentPhoto, currentCoords) {
    setIsSending(true);

    try {
      // Flag only, never block: at most a short wait, and no result is fine.
      const faceCheck = await faceCheckOf(currentPhoto);
      const payload = { coords: currentCoords, photoUri: currentPhoto.uri, ...(faceCheck ? { faceCheck } : {}) };
      const options = { requestKey: keyFor(`${mode}:${currentPhoto.uri}`) };
      await (mode === CAPTURE_MODES.CHECK_OUT ? checkOut(payload, options) : checkIn(payload, options));
      navigation.goBack();
      confirmDone(copy.done(), { spoken: copy.spoken(), afterLeaving: true });
    } catch (error) {
      setIsSending(false);
      sentFor.current = null;
      showProblem({ message: messageFromError(error), fix: FIXES.retry(() => send(currentPhoto, currentCoords)) });
    }
  }

  // The photo is in hand: send as soon as the location is settled.
  useEffect(() => {
    if (!photo || sentFor.current === photo.uri) {
      return;
    }

    if (fixStatus === FIX_STATUS.FOUND && coords) {
      if (!isOnline) {
        showProblem({ message: t("No internet. Check In needs the internet."), fix: FIXES.retry(() => setPhoto({ ...photo })) });
        return;
      }
      sentFor.current = photo.uri;
      send(photo, coords);
      return;
    }

    // The hook already kept looking for 45 s: send what it has; the server decides.
    if (fixStatus === FIX_STATUS.POOR) {
      acceptPoorFix();
      return;
    }

    const problem = locationProblem(fixStatus, requestFix);
    if (problem) {
      showProblem(problem);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photo, fixStatus, coords, isOnline]);

  // Back from the phone's settings with the location on: look again by itself.
  useEffect(() => {
    const unsubscribe = navigation.addListener("focus", () => {
      if (fixStatus !== FIX_STATUS.FOUND && fixStatus !== FIX_STATUS.LOCATING) {
        requestFix();
      }
    });
    return unsubscribe;
  }, [navigation, fixStatus, requestFix]);

  let statusLine = null;
  if (isSending) statusLine = t("Sending…");
  else if (fixStatus === FIX_STATUS.LOCATING || fixStatus === FIX_STATUS.IDLE) {
    statusLine = coords
      ? t("Finding your location… {seconds} s · now {accuracy}", { seconds: location.elapsedSeconds || 0, accuracy: formatAccuracy(coords.accuracy) })
      : t("Finding your location… {seconds} s (up to {max} s)", { seconds: location.elapsedSeconds || 0, max: MAX_SECONDS });
  } else if (fixStatus === FIX_STATUS.FOUND || fixStatus === FIX_STATUS.POOR) statusLine = t("Location found ✓");
  else statusLine = locationProblem(fixStatus, requestFix)?.message || null;

  return (
    <TapCamera
      facing="front"
      title={copy.title()}
      icon={copy.icon}
      status={statusLine}
      busy={isSending || Boolean(photo && fixStatus === FIX_STATUS.LOCATING)}
      // The face count starts now, while the location settles (faceCheck.js).
      onPhoto={async (taken) => {
        setPhoto({ ...taken, faceCheck: checkFace(taken.uri) });
        // The last look failed: look again for this photo. Location turned on
        // from the quick settings never leaves the app, so nothing else would.
        if (locationProblem(fixStatus, requestFix)) requestFix();
      }}
      onClose={() => navigation.goBack()}
      testID={`field-capture-${mode}`}
    />
  );
}

export default FieldCaptureScreen;
