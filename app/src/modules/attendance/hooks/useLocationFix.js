import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import Geolocation from "@react-native-community/geolocation";
import {
  ACCEPTABLE_ACCURACY_METERS,
  LAST_KNOWN_MAX_AGE_MS,
  LOCATION_FIX_MAX_WAIT_MS,
  PRECISE_ACCURACY_METERS,
} from "../../../constants/attendance.constants";
import { FINE_LOCATION_PERMISSION, PERMISSION_STATUS, requestPermission } from "../../../utils/permissions.utils";
import { readLocationState, selectFusedLocationProvider } from "../../../utils/location.utils";

/**
 * The check-in location (app-plan.md §1.2; indoors, 2026-12-10).
 *
 * The fused provider (GPS + Wi-Fi + mobile network) is asked for a fix no
 * older than two minutes, and watched at the same time. The first fix within
 * ACCEPTABLE_ACCURACY_METERS is accepted at once (FOUND) and then improved
 * while the person lines up the photo, until it is precise or
 * LOCATION_FIX_MAX_WAIT_MS have passed. While looking, `elapsedSeconds` and
 * `coords.accuracy` (the best so far) are there to show.
 *
 *   locating      — looking, up to LOCATION_FIX_MAX_WAIT_MS
 *   found         — a fix within the acceptable accuracy (may still improve)
 *   poor          — only a less precise fix in the time; the caller may take
 *                   it anyway — the server records what it gets
 *   timeout       — no fix in time
 *   accuracy_off  — no fix in time, and Google Location Accuracy is off (the
 *                   phone can only use GPS, which rarely works indoors)
 *   unavailable   — location is switched off on the phone
 *   denied        — the permission was refused this time; may ask again
 *   blocked       — "don't ask again"; only the settings page can change it
 *
 * Back in the app after a failure (from the phone's settings, usually), it
 * looks again by itself.
 */
export const FIX_STATUS = {
  IDLE: "idle",
  LOCATING: "locating",
  FOUND: "found",
  POOR: "poor",
  TIMEOUT: "timeout",
  ACCURACY_OFF: "accuracy_off",
  UNAVAILABLE: "unavailable",
  DENIED: "denied",
  BLOCKED: "blocked",
};

// @react-native-community/geolocation's PositionError codes.
const ERROR_PERMISSION_DENIED = 1;
const ERROR_POSITION_UNAVAILABLE = 2;
const ERROR_TIMEOUT = 3;

/** States a return to the app should look again from. */
const RECHECK_ON_RETURN = [FIX_STATUS.UNAVAILABLE, FIX_STATUS.ACCURACY_OFF, FIX_STATUS.BLOCKED, FIX_STATUS.TIMEOUT];

const FIX_OPTIONS = {
  enableHighAccuracy: true,
  timeout: LOCATION_FIX_MAX_WAIT_MS,
  maximumAge: LAST_KNOWN_MAX_AGE_MS,
};

const WATCH_OPTIONS = {
  enableHighAccuracy: true,
  maximumAge: LAST_KNOWN_MAX_AGE_MS,
  interval: 2000,
  fastestInterval: 1000,
  distanceFilter: 0,
};

function toFix(position) {
  return {
    lat: position.coords.latitude,
    lng: position.coords.longitude,
    accuracy: position.coords.accuracy,
    // Android marks a fix from a fake-GPS app; the server flags it (owner,
    // 2026-12-11). Sent only when true, so a normal fix is unchanged.
    ...(position.mocked === true ? { mocked: true } : {}),
  };
}

function useLocationFix({ auto = true } = {}) {
  const [status, setStatus] = useState(FIX_STATUS.IDLE);
  const [coords, setCoords] = useState(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [accuracyOff, setAccuracyOff] = useState(false);
  const isMounted = useRef(true);
  const statusRef = useRef(FIX_STATUS.IDLE);
  // Each request is one attempt; a newer one (or leaving) ends the older.
  const attempt = useRef(null);

  const setBoth = useCallback((next) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const stopAttempt = useCallback(() => {
    const current = attempt.current;
    if (!current) {
      return;
    }
    current.stopped = true;
    if (current.watchId != null) {
      Geolocation.clearWatch(current.watchId);
      current.watchId = null;
    }
    clearTimeout(current.deadline);
    clearInterval(current.ticker);
  }, []);

  useEffect(() => {
    isMounted.current = true;

    return () => {
      isMounted.current = false;
      stopAttempt();
    };
  }, [stopAttempt]);

  const request = useCallback(async () => {
    stopAttempt();
    const current = { stopped: false, best: null, watchId: null, deadline: null, ticker: null, accuracyOff: false };
    attempt.current = current;
    const isLive = () => isMounted.current && attempt.current === current && !current.stopped;

    setBoth(FIX_STATUS.LOCATING);
    setCoords(null);
    setElapsedSeconds(0);
    setAccuracyOff(false);

    const permission = await requestPermission(FINE_LOCATION_PERMISSION);

    if (!isLive()) {
      return;
    }

    if (permission === PERMISSION_STATUS.BLOCKED || permission === PERMISSION_STATUS.DENIED) {
      current.stopped = true;
      setBoth(permission === PERMISSION_STATUS.BLOCKED ? FIX_STATUS.BLOCKED : FIX_STATUS.DENIED);
      return;
    }

    const phone = await readLocationState();

    if (!isLive()) {
      return;
    }

    if (!phone.enabled) {
      current.stopped = true;
      setBoth(FIX_STATUS.UNAVAILABLE);
      return;
    }

    current.accuracyOff = !phone.network;
    setAccuracyOff(current.accuracyOff);
    selectFusedLocationProvider();

    const finish = (endStatus) => {
      stopAttempt();
      if (isMounted.current && attempt.current === current) {
        setBoth(endStatus);
      }
    };

    // The time is up: keep a found fix; otherwise say why there is none.
    const timeUp = () => {
      if (!isLive()) {
        return;
      }
      if (statusRef.current === FIX_STATUS.FOUND) {
        stopAttempt();
      } else if (current.best) {
        finish(FIX_STATUS.POOR);
      } else {
        finish(current.accuracyOff ? FIX_STATUS.ACCURACY_OFF : FIX_STATUS.TIMEOUT);
      }
    };

    const onFix = (position) => {
      if (!isLive()) {
        return;
      }
      const fix = toFix(position);
      if (current.best && fix.accuracy >= current.best.accuracy) {
        return;
      }
      current.best = fix;
      setCoords(fix);
      if (fix.accuracy <= ACCEPTABLE_ACCURACY_METERS && statusRef.current !== FIX_STATUS.FOUND) {
        setBoth(FIX_STATUS.FOUND);
      }
      if (fix.accuracy <= PRECISE_ACCURACY_METERS) {
        stopAttempt();
      }
    };

    const onError = async (error) => {
      if (!isLive()) {
        return;
      }
      if (error?.code === ERROR_PERMISSION_DENIED) {
        finish(FIX_STATUS.BLOCKED);
        return;
      }
      if (error?.code === ERROR_POSITION_UNAVAILABLE) {
        // Indoors the provider says "unavailable" now and then; only a
        // location switch turned off ends the look.
        const now = await readLocationState();
        if (isLive() && !now.enabled) {
          finish(FIX_STATUS.UNAVAILABLE);
        }
        return;
      }
      if (error?.code === ERROR_TIMEOUT) {
        timeUp();
      }
    };

    const startedAt = Date.now();
    current.deadline = setTimeout(timeUp, LOCATION_FIX_MAX_WAIT_MS);
    current.ticker = setInterval(() => {
      if (isLive()) {
        setElapsedSeconds(Math.round((Date.now() - startedAt) / 1000));
      }
    }, 1000);

    current.watchId = Geolocation.watchPosition(onFix, onError, WATCH_OPTIONS);
    Geolocation.getCurrentPosition(onFix, onError, FIX_OPTIONS);
  }, [setBoth, stopAttempt]);

  /** "Check in anyway": keep the imprecise fix as the one to send. */
  const acceptPoorFix = useCallback(() => {
    if (statusRef.current === FIX_STATUS.POOR) {
      setBoth(FIX_STATUS.FOUND);
    }
  }, [setBoth]);

  // Back from the phone's settings: look again if the last look failed.
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active" && RECHECK_ON_RETURN.includes(statusRef.current)) {
        request();
      }
    });
    return () => subscription?.remove?.();
  }, [request]);

  useEffect(() => {
    if (auto) {
      request();
    }
  }, [auto, request]);

  return { status, coords, elapsedSeconds, accuracyOff, request, acceptPoorFix };
}

export default useLocationFix;
