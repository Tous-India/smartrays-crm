import { useState } from "react";
import ListRow from "../../components/ListRow";
import { confirmDone, FIXES, showProblem } from "../../feedback/feedback";
import { messageFromError } from "../../utils/apiError.utils";
import { openAppSettings } from "../../utils/permissions.utils";
import { t } from "../../i18n";
import { ensureNotificationPermission, notificationsAllowed, registerForPush } from "./push.service";
import { sendTestPush } from "./pushApi";

/**
 * Me → "Send test notification" (owner, 15 Dec 2026): one push to my own
 * phones, and no record in the CRM. The server says what happened; the words
 * are the app's, so they follow the phone's language.
 */
function problemText(result) {
  switch (result.reason) {
    case "no_app":
    case "signed_out":
      return t("This phone is not registered for notifications. Log out, log in again and retry.");
    case "token_expired":
      return t("The notification token expired. Close the app, open it again and retry.");
    case "push_disabled":
      return t("Notifications are not switched on for the CRM yet. Tell the admin.");
    default:
      return t("The test notification could not be sent. Tell the admin.");
  }
}

function TestPushRow(listProps) {
  const [isSending, setIsSending] = useState(false);

  async function handlePress() {
    setIsSending(true);
    try {
      if (!(await notificationsAllowed()) && !(await ensureNotificationPermission())) {
        showProblem({
          message: t("Notifications are off on this phone. Turn them on first."),
          fix: { label: t("Open settings"), icon: "settings", onPress: openAppSettings },
        });
        return;
      }
      // The server must know this phone as it is now: its token, and that
      // notifications are allowed (they may just have been turned on).
      await registerForPush();
      const result = (await sendTestPush()).data.data;
      if (result.sent > 0) {
        confirmDone(result.sent === 1 ? t("Sent to 1 device") : t("Sent to {count} devices", { count: result.sent }));
      } else {
        showProblem({ message: problemText(result), fix: FIXES.ok() });
      }
    } catch (error) {
      showProblem({ message: messageFromError(error), fix: FIXES.ok() });
    } finally {
      setIsSending(false);
    }
  }

  return (
    <ListRow
      {...listProps}
      icon="paper-plane-outline"
      title={t("Send test notification")}
      subtitle={t("Check that notifications reach this phone")}
      disabled={isSending}
      onPress={handlePress}
      testID="me-test-push"
    />
  );
}

export default TestPushRow;
