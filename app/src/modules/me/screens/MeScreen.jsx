import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import PrimaryButton from "../../../components/PrimaryButton";
import { SkeletonBlock } from "../../../components/Skeleton";
import useServerData from "../../../hooks/useServerData";
import useSessionStore from "../../../store/sessionStore";
import useMyPermissions, { can } from "../../../hooks/useMyPermissions";
import { signOut } from "../../auth/session.service";
import { getMyTeam } from "../api/meApi";
import { SCREENS } from "../../../constants/screens.constants";
import { roleLabel } from "../../../constants/roles.constants";
import { messageFromError } from "../../../utils/apiError.utils";
import { colors, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";
import { confirmDone, setVoiceEnabled, useVoiceStore } from "../../../feedback/feedback";
import { ensureNotificationPermission, notificationsAllowed } from "../../push/push.service";
import { openAppSettings } from "../../../utils/permissions.utils";

/**
 * Me (app-plan.md §1.6): who the server says you are — name, role,
 * designation, department (your team) and manager (its head) — read-only;
 * the doors to attendance history and payslips; and sign out. Editing a
 * profile stays on the web.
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
  const hasPayslips = permissions === null || can(permissions, "payroll", "view");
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

      <Card testID="me-profile">
        <Text style={typography.title}>{user?.name}</Text>
        <Text style={[typography.subtitle, styles.line]}>{user?.email}</Text>
        <Row label={t("Role")} value={roleLabel(user?.role)} />
        {user?.designation ? <Row label={t("Designation")} value={user.designation} /> : null}
        <Row label={t("Department")} value={teamLine((data) => data?.name)} testID="me-department" />
        <Row label={t("Manager")} value={teamLine((data) => data?.head?.name)} testID="me-manager" />
      </Card>

      <LinkRow
        icon="time-outline"
        title={t("Attendance history")}
        subtitle={t("Your days, times and hours by month")}
        onPress={() => navigation.navigate(SCREENS.ATTENDANCE_HISTORY)}
        testID="me-attendance-history"
      />
      {/* 2026-12-11 (redesign B1): Leave is no longer a tab of its own in the office app — it opens from here. */}
      <LinkRow
        icon="calendar-outline"
        title={t("My leave")}
        subtitle={t("Your balance and requests")}
        onPress={() => navigation.navigate(SCREENS.LEAVE, { fromMe: true })}
        testID="me-leave"
      />
      {hasPayslips ? (
        <LinkRow
          icon="document-text-outline"
          title={t("Payslips")}
          subtitle={t("Approved payroll runs, as PDFs")}
          onPress={() => navigation.navigate(SCREENS.PAYSLIPS)}
          testID="me-payslips"
        />
      ) : null}

      {canClaim ? (
        <LinkRow
          icon="receipt-outline"
          title={t("My expenses")}
          subtitle={t("Claim money you paid for work, with the receipt")}
          onPress={() => navigation.navigate(SCREENS.MY_EXPENSES)}
          testID="me-expenses"
        />
      ) : null}

      {/* 2026-12-08: the language, spoken confirmations and the phone's setup check, for managers too. */}
      <LinkRow
        icon="language"
        title={t("Language")}
        subtitle={t("हिंदी / English")}
        onPress={() => navigation.navigate(SCREENS.LANGUAGE)}
        testID="me-language"
      />
      <LinkRow
        icon={voiceOn ? "volume-high" : "volume-mute"}
        title={voiceOn ? t("Voice on") : t("Voice off")}
        subtitle={t("Speak a short confirmation after each action")}
        onPress={async () => {
          await setVoiceEnabled(!voiceOn);
          confirmDone(voiceOn ? t("Voice off") : t("Voice on"));
        }}
        testID="me-voice"
      />
      {/* 2026-12-10 (redesign F): are CRM notifications popping up on this phone? */}
      <LinkRow
        icon={popUps === false ? "notifications-off" : "notifications"}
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
      <LinkRow
        icon="shield-checkmark"
        title={t("Setup check")}
        subtitle={t("Camera, location, notifications and battery on this phone")}
        onPress={() => navigation.navigate(SCREENS.SETUP_CHECK)}
        testID="me-setup-check"
      />

      <PrimaryButton title={t("Sign out")} icon="log-out-outline" onPress={signOut} style={styles.signOut} testID="me-sign-out" />
    </Screen>
  );
}

/** `value === null` means "still loading" — a placeholder the width of a name. */
function Row({ label, value, testID }) {
  return (
    <>
      <Text style={[typography.label, styles.rowLabel]}>{label}</Text>
      {value === null ? (
        <SkeletonBlock width={140} height={14} style={styles.rowSkeleton} />
      ) : (
        <Text style={typography.body} testID={testID}>
          {value}
        </Text>
      )}
    </>
  );
}

function LinkRow({ icon, title, subtitle, onPress, testID }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.link, pressed && styles.linkPressed]} testID={testID}>
      <Ionicons name={icon} size={24} color={colors.brandNavy} />
      <View style={styles.linkText}>
        <Text style={[typography.body, styles.linkTitle]}>{title}</Text>
        <Text style={typography.small}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  line: { marginTop: spacing.xs },
  rowLabel: { marginTop: spacing.md, marginBottom: 2 },
  rowSkeleton: { marginTop: 2 },
  link: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.lg,
    marginBottom: spacing.md,
    minHeight: 64,
  },
  linkPressed: { opacity: 0.8 },
  linkText: { flex: 1 },
  linkTitle: { fontWeight: "600" },
  signOut: { marginTop: spacing.xl },
});

export default MeScreen;
