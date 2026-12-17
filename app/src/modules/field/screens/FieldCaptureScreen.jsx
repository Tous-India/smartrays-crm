import { useEffect, useRef, useState } from "react";
import { NativeModules } from "react-native";
import TapCamera from "../components/TapCamera";
import useIsOnline from "../../../hooks/useIsOnline";
import useLocationFix, { FIX_STATUS } from "../../attendance/hooks/useLocationFix";
import { checkIn, checkOut } from "../../attendance/api/attendanceApi";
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
 */
const COPY = {
  [CAPTURE_MODES.CHECK_IN]: { title: () => t("Check In"), icon: "finger-print", done: () => t("Check In done"), spoken: () => t("Your check-in is done") },
  [CAPTURE_MODES.CHECK_OUT]: { title: () => t("Check Out"), icon: "log-out-outline", done: () => t("Check Out done"), spoken: () => t("Your check-out is done") },
};

async function isLocationSwitchOn() {
  try {
    return (await NativeModules.SmartraysPhone?.isLocationEnabled?.()) !== false;
  } catch {
    return true;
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
  const retriedPoorFix = useRef(false);
  const sentFor = useRef(null);
  // One ID per photo: a retry of the same photo can never check in twice.
  const { keyFor } = useRequestKeys();

  async function send(currentPhoto, currentCoords) {
    setIsSending(true);

    try {
      const payload = { coords: currentCoords, photoUri: currentPhoto.uri };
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

    if (fixStatus === FIX_STATUS.POOR) {
      if (!retriedPoorFix.current) {
        retriedPoorFix.current = true;
        requestFix();
      } else {
        acceptPoorFix();
      }
      return;
    }

    if (fixStatus === FIX_STATUS.DENIED) {
      showProblem({ message: t("Allow location to Check In."), fix: { ...FIXES.retry(requestFix), label: t("Allow location"), icon: "location" } });
      return;
    }

    if (fixStatus === FIX_STATUS.BLOCKED) {
      showProblem({ message: t("Location is not allowed for Smartrays."), fix: FIXES.settings() });
      return;
    }

    if (fixStatus === FIX_STATUS.TIMEOUT || fixStatus === FIX_STATUS.UNAVAILABLE) {
      isLocationSwitchOn().then((on) =>
        showProblem(
          on
            ? { message: t("Location not found. Step outside and try again."), fix: FIXES.retry(requestFix) }
            : { message: t("Location is off. Turn it on."), fix: FIXES.location() }
        )
      );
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
  else if (fixStatus === FIX_STATUS.LOCATING || fixStatus === FIX_STATUS.IDLE) statusLine = t("Finding your location…");
  else if (fixStatus === FIX_STATUS.FOUND || fixStatus === FIX_STATUS.POOR) statusLine = t("Location found ✓");

  return (
    <TapCamera
      facing="front"
      title={copy.title()}
      icon={copy.icon}
      status={statusLine}
      busy={isSending || Boolean(photo && fixStatus === FIX_STATUS.LOCATING)}
      onPhoto={async (taken) => setPhoto(taken)}
      onClose={() => navigation.goBack()}
      testID={`field-capture-${mode}`}
    />
  );
}

export default FieldCaptureScreen;
