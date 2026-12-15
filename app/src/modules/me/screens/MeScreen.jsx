import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import ListGroup from "../../../components/ListGroup";
import ListRow from "../../../components/ListRow";
import ProfileCard from "../components/ProfileCard";
import AppVersionLine from "../components/AppVersionLine";
import { SkeletonBlock } from "../../../components/Skeleton";
import useServerData from "../../../hooks/useServerData";
import useSessionStore from "../../../store/sessionStore";
import useMyPermissions, { can, canViewOwnPayslips } from "../../../hooks/useMyPermissions";
import { signOut } from "../../auth/session.service";
import { getMyTeam } from "../api/meApi";
import { SCREENS } from "../../../constants/screens.constants";
import { messageFromError } from "../../../utils/apiError.utils";
import { spacing, typography } from "../../../theme";
import { t } from "../../../i18n";
import { confirmDone, setVoiceEnabled, useVoiceStore } from "../../../feedback/feedback";
import { ensureNotificationPermission, notificationsAllowed } from "../../push/push.service";
import TestPushRow from "../../push/TestPushRow";
import { openAppSettings } from "../../../utils/permissions.utils";

/**
 * Me in the office app (app-plan.md §1.6; 2026-12-12 app redesign v2): who
 * the server says you are — name, email, role, designation, department
 * (your team) and manager (its head), read-only — then settings-style rows
 * in groups: my things (attendance history, leave, payslips, expenses) and
 * this phone (language, voice, pop-ups, setup check); sign out; the app
 * version. Editing a profile stays on the web.
 */
function MeScreen({ navigation }) {
  const voiceOn = useVoiceStore((state) => state.enabled);
  const user = useSessionStore((state) => state.user);
  const team = useServerData(async () => (await getMyTeam()).data.data);
  const [popUps, setPopUps] = useState(null);

  useEffect(() => {
    let active = true;
    notificationsAllowed()
      .then((allowed) => active && setPopUps(Boolean(allowed)))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  // Own payslips need payroll.view on the server; without it (a sales
  // associate, a manager) the door would only lead to a refusal. Shown while
  // the permissions are still loading.
  const { permissions } = useMyPermissions();
  const hasPayslips = permissions === null || canViewOwnPayslips(permissions, user?.role);
  // Expenses (2026-12-07): anyone who may claim. Hidden while loading — a
  // door that leads to a refusal is worse than one that appears a moment later.
  const canClaim = permissions !== null && can(permissions, "expenses", "create");

  function teamLine(pick) {
    if (team.isLoading) {
      return null;
    }

    if (team.error) {
      return messageFromError(team.error);
    }

    return pick(team.data) || "—";
  }

  return (
    <Screen onRefresh={team.refetch} refreshing={team.isRefreshing} testID="me-screen">
      <ScreenHeader title={t("Me")} />

      <ProfileCard user={user}>
        {user?.designation ? <Row label={t("Designation")} value={user.designation} testID="me-designation" /> : null}
        <Row label={t("Department")} value={teamLine((data) => data?.name)} testID="me-department" />
        <Row label={t("Manager")} value={teamLine((data) => data?.head?.name)} testID="me-manager" />
      </ProfileCard>

      <ListGroup title={t("My things")} testID="me-group-mine">
        <ListRow
          icon="time-outline"
          title={t("Attendance history")}
          subtitle={t("Your days, times and hours by month")}
          onPress={() => navigation.navigate(SCREENS.ATTENDANCE_HISTORY)}
          testID="me-attendance-history"
        />
        {/* Leave opens from here when Money takes its tab (tabs.config.js). */}
        {user?.role === "admin" ? null : (
          <ListRow
            icon="calendar-outline"
            title={t("My leave")}
            subtitle={t("Your balance and requests")}
            onPress={() => navigation.navigate(SCREENS.LEAVE, { fromMe: true })}
            testID="me-leave"
          />
        )}
        {hasPayslips ? (
          <ListRow
            icon="document-text-outline"
            title={t("Payslips")}
            subtitle={t("Approved payroll runs, as PDFs")}
            onPress={() => navigation.navigate(SCREENS.PAYSLIPS)}
            testID="me-payslips"
          />
        ) : null}
        {canClaim ? (
          <ListRow
            icon="receipt-outline"
            title={t("My claims")}
            subtitle={t("Claim money you paid for work, with the receipt")}
            onPress={() => navigation.navigate(SCREENS.MY_EXPENSES)}
            testID="me-expenses"
          />
        ) : null}
      </ListGroup>

      <ListGroup title={t("This phone")} testID="me-group-phone">
        <ListRow
          icon={voiceOn ? "volume-high-outline" : "volume-mute-outline"}
          title={voiceOn ? t("Voice on") : t("Voice off")}
          subtitle={t("Speak a short confirmation after each action")}
          onPress={async () => {
            await setVoiceEnabled(!voiceOn);
            confirmDone(voiceOn ? t("Voice off") : t("Voice on"));
          }}
          testID="me-voice"
        />
        {/* Are CRM notifications popping up on this phone? */}
        <ListRow
          icon={popUps === false ? "notifications-off-outline" : "notifications-outline"}
          title={popUps === false ? t("Phone pop-ups off") : t("Phone pop-ups on")}
          subtitle={popUps === false ? t("Tap to turn on — CRM notifications then arrive even when the app is closed") : t("CRM notifications arrive even when the app is closed")}
          onPress={async () => {
            if (popUps === false && (await ensureNotificationPermission())) {
              setPopUps(true);
              return;
            }
            openAppSettings();
          }}
          testID="me-popups"
        />
        <TestPushRow />
        <ListRow
          icon="shield-checkmark-outline"
          title={t("Setup check")}
          subtitle={t("Camera, location, notifications and battery on this phone")}
          onPress={() => navigation.navigate(SCREENS.SETUP_CHECK)}
          testID="me-setup-check"
        />
      </ListGroup>

      <ListGroup testID="me-group-account">
        <ListRow icon="log-out-outline" title={t("Sign out")} danger onPress={signOut} testID="me-sign-out" />
      </ListGroup>

      <AppVersionLine />
    </Screen>
  );
}

/** `value === null` means "still loading" — a placeholder the width of a name. */
function Row({ label, value, testID }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      {value === null ? (
        <SkeletonBlock width={120} height={14} />
      ) : (
        <Text style={styles.rowValue} numberOfLines={1} testID={testID}>
          {value}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md, paddingVertical: spacing.xs },
  rowLabel: { ...typography.small },
  rowValue: { ...typography.body, flexShrink: 1, textAlign: "right" },
});

export default MeScreen;
