import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import AlertCard from "../../components/AlertCard";
import { ensureNotificationPermission, notificationsAllowed, syncPushRegistration } from "./push.service";
import { openAppSettings } from "../../utils/permissions.utils";
import { t } from "../../i18n";

/**
 * "Turn on notifications to get new tasks" (18 Dec 2026, Home). Shown only
 * while Android says this app may not show notifications — new work then
 * reaches the person only inside the app. Checked when Home opens and when
 * the app comes back from Settings. The button asks once (if Android still
 * may) and otherwise opens this app's settings page.
 */
function PushOffBanner() {
  const [allowed, setAllowed] = useState(true);

  const check = useCallback(() => {
    notificationsAllowed()
      .then((value) => setAllowed(value !== false))
      .catch(() => {});
  }, []);

  useFocusEffect(check);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => state === "active" && check());
    return () => subscription.remove();
  }, [check]);

  if (allowed) {
    return null;
  }

  async function turnOn() {
    if (await ensureNotificationPermission()) {
      setAllowed(true);
      syncPushRegistration().catch(() => {});
      return;
    }
    openAppSettings();
  }

  return (
    <AlertCard
      icon="notifications-off-outline"
      text={t("Turn on notifications to get new tasks")}
      actionLabel={t("Turn on")}
      onAction={turnOn}
      actionTestID="push-off-turn-on"
      testID="push-off-banner"
    />
  );
}

export default PushOffBanner;
