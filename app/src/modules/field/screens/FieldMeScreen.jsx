import { useCallback } from "react";
import { useFocusEffect } from "@react-navigation/native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import ProfileCard from "../../me/components/ProfileCard";
import AppVersionLine from "../../me/components/AppVersionLine";
import ListGroup from "../../../components/ListGroup";
import ListRow from "../../../components/ListRow";
import useSessionStore from "../../../store/sessionStore";
import useServerData from "../../../hooks/useServerData";
import useMyPermissions, { can, canAny } from "../../../hooks/useMyPermissions";
import { canSeeProjects } from "../../money/projects.utils";
import { listNotifications } from "../../notifications/api/notificationApi";
import { signOut } from "../../auth/session.service";
import { askConfirm, confirmDone, setVoiceEnabled, useVoiceStore } from "../../../feedback/feedback";
import { fieldTabKeys } from "../../../navigation/tabs.config";
import { SCREENS } from "../../../constants/screens.constants";
import { t } from "../../../i18n";

/**
 * Me for field staff, sales associates and the accountant (2026-12-12, app
 * redesign v2): who you are, then everything that is not a daily action as
 * settings-style list rows in groups — my things (hours, payslips, claims,
 * team), the money screens when there is no Money tab, and the phone
 * (messages, language, voice, setup check) — then Log out (it asks once,
 * so a stray tap does not sign anyone out in the field) and the app version.
 *
 * The same doors, the same permissions as before; the work screens
 * (complaints, services, AMC, customers, a new complaint) moved to the Work
 * tab.
 */
function FieldMeScreen({ navigation, route }) {
  const user = useSessionStore((state) => state.user);
  const { permissions } = useMyPermissions();
  const canClaim = permissions !== null && can(permissions, "expenses", "create");
  const hasPayslips = permissions === null || can(permissions, "payroll", "view");
  // The money screens, by permission — read only. In the Money tab when it shows; here otherwise.
  const moneyTab = fieldTabKeys(user?.role, permissions).includes("money");
  const seesPayments = can(permissions, "payments", "view");
  const seesProjects = canSeeProjects(permissions);
  const seesOfficeExpenses = canAny(permissions, "expenses", ["view_all", "view_team"]);
  const seesMoney = can(permissions, "expenses", "view_all") && seesPayments;
  const voiceOn = useVoiceStore((state) => state.enabled);
  const notifications = useServerData(async () => (await listNotifications()).data.data, { initialData: [], deps: [user?._id] });
  const unread = notifications.data.filter((notification) => !notification.isRead).length;
  const { refetch } = notifications;

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch])
  );

  async function toggleVoice() {
    await setVoiceEnabled(!voiceOn);
    confirmDone(voiceOn ? t("Voice off") : t("Voice on"));
  }

  function askSignOut() {
    askConfirm({ message: t("Log out?"), answer: { label: t("Log out"), icon: "log-out-outline", onPress: signOut } });
  }

  const go = (screen) => () => navigation.navigate(screen);

  return (
    <Screen testID="field-me-screen">
      <ScreenHeader title={t("Me")} onBack={route?.params?.asTab ? undefined : () => navigation.goBack()} />

      <ProfileCard user={user} />

      <ListGroup title={t("My things")} testID="me-group-mine">
        <ListRow icon="time-outline" title={t("My hours")} subtitle={t("Your days, times and hours by month")} onPress={go(SCREENS.ATTENDANCE_HISTORY)} testID="me-tile-hours" />
        {hasPayslips ? <ListRow icon="document-text-outline" title={t("Payslips")} subtitle={t("Approved payroll runs, as PDFs")} onPress={go(SCREENS.PAYSLIPS)} testID="me-tile-payslips" /> : null}
        {canClaim ? <ListRow icon="receipt-outline" title={t("Claim an expense")} subtitle={t("Money you paid for work, with the receipt")} onPress={go(SCREENS.QUICK_CLAIM)} testID="me-tile-claim" /> : null}
        {canClaim ? <ListRow icon="list-outline" title={t("My expenses")} subtitle={t("Your claims and their answers")} onPress={go(SCREENS.MY_EXPENSES)} testID="me-tile-expenses" /> : null}
        <ListRow icon="people-outline" title={t("My team")} subtitle={t("Who leads your team and who is on it")} onPress={go(SCREENS.MY_TEAM)} testID="me-tile-team" />
      </ListGroup>

      {!moneyTab ? (
        <ListGroup title={t("Money")} testID="me-group-money">
          {seesProjects ? <ListRow icon="construct-outline" title={t("Projects")} onPress={go(SCREENS.PROJECTS)} testID="me-tile-projects" /> : null}
          {seesPayments ? <ListRow icon="wallet-outline" title={t("Payments")} onPress={go(SCREENS.PAYMENTS)} testID="me-tile-payments" /> : null}
          {seesOfficeExpenses ? <ListRow icon="receipt-outline" title={t("Office expenses")} onPress={go(SCREENS.EXPENSES_OFFICE)} testID="me-tile-office-expenses" /> : null}
          {seesMoney ? <ListRow icon="swap-vertical-outline" title={t("Money In vs Out")} onPress={go(SCREENS.MONEY)} testID="me-tile-money" /> : null}
        </ListGroup>
      ) : null}

      <ListGroup title={t("This phone")} testID="me-group-phone">
        <ListRow icon="notifications-outline" title={t("Messages")} badge={unread} onPress={go(SCREENS.NOTIFICATIONS)} testID="me-tile-notifications" />
        <ListRow icon="language-outline" title={t("Language")} right={t("हिंदी / English")} onPress={go(SCREENS.LANGUAGE)} testID="me-tile-language" />
        <ListRow
          icon={voiceOn ? "volume-high-outline" : "volume-mute-outline"}
          title={voiceOn ? t("Voice on") : t("Voice off")}
          subtitle={t("Speak a short confirmation after each action")}
          onPress={toggleVoice}
          testID="me-tile-voice"
        />
        <ListRow icon="shield-checkmark-outline" title={t("Setup check")} subtitle={t("Camera, location, notifications and battery on this phone")} onPress={go(SCREENS.SETUP_CHECK)} testID="me-tile-setup" />
      </ListGroup>

      <ListGroup testID="me-group-account">
        <ListRow icon="log-out-outline" title={t("Log out")} danger onPress={askSignOut} testID="me-tile-logout" />
      </ListGroup>

      <AppVersionLine />
    </Screen>
  );
}

export default FieldMeScreen;
