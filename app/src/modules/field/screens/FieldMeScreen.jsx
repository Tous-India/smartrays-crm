import { useCallback } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Screen from "../../../components/Screen";
import FieldHeader from "../components/FieldHeader";
import BigTile from "../components/BigTile";
import useSessionStore from "../../../store/sessionStore";
import useServerData from "../../../hooks/useServerData";
import useMyPermissions, { can, canAny } from "../../../hooks/useMyPermissions";
import { canSeeProjects } from "../../money/projects.utils";
import { listNotifications } from "../../notifications/api/notificationApi";
import { signOut } from "../../auth/session.service";
import { askConfirm, confirmDone, setVoiceEnabled, useVoiceStore } from "../../../feedback/feedback";
import { SCREENS } from "../../../constants/screens.constants";
import { roleLabel } from "../../../constants/roles.constants";
import { canAddComplaint } from "../../complaints/complaints.utils";
import { t } from "../../../i18n";
import { colors, spacing } from "../../../theme";

/**
 * Me for field staff (2026-12-08, tap-only app): everything that is not a
 * daily action, one tap away, as big pictures — claim an expense, my
 * expenses, my hours, payslips, notifications, language, the spoken
 * confirmations on/off, the setup check, and log out (which asks once, so a
 * stray tap does not sign anyone out in the field).
 */
function FieldMeScreen({ navigation, route }) {
  const user = useSessionStore((state) => state.user);
  const { permissions } = useMyPermissions();
  const canClaim = permissions !== null && can(permissions, "expenses", "create");
  const hasPayslips = permissions === null || can(permissions, "payroll", "view");
  // The accountant (2026-12-11): the money screens, by permission — read only.
  const seesPayments = can(permissions, "payments", "view");
  const seesProjects = canSeeProjects(permissions);
  const seesOfficeExpenses = canAny(permissions, "expenses", ["view_all", "view_team"]);
  const seesMoney = can(permissions, "expenses", "view_all") && seesPayments;
  const isComplaintAssigner = canAny(permissions, "complaints", ["assign", "view_all"]);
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

  const tiles = [
    seesProjects && { key: "projects", icon: "construct", label: t("Projects"), color: "#1565c0", onPress: () => navigation.navigate(SCREENS.PROJECTS) },
    seesPayments && { key: "payments", icon: "wallet", label: t("Payments"), color: "green", onPress: () => navigation.navigate(SCREENS.PAYMENTS) },
    seesOfficeExpenses && { key: "office-expenses", icon: "receipt-outline", label: t("Office expenses"), color: "#ef6c00", onPress: () => navigation.navigate(SCREENS.EXPENSES_OFFICE) },
    seesMoney && { key: "money", icon: "swap-vertical", label: t("Money In vs Out"), color: "#3949ab", onPress: () => navigation.navigate(SCREENS.MONEY) },
    canClaim && { key: "claim", icon: "receipt", label: t("Expense"), color: "purple", onPress: () => navigation.navigate(SCREENS.QUICK_CLAIM) },
    canClaim && { key: "expenses", icon: "list", label: t("My expenses"), color: "#8e24aa", onPress: () => navigation.navigate(SCREENS.MY_EXPENSES) },
    // 2026-12-11: the Service department adds a complaint (a customer called, or they saw it themselves).
    canAddComplaint(user) && { key: "complaint", icon: "build", label: t("New complaint"), color: "#c62828", onPress: () => navigation.navigate(SCREENS.NEW_COMPLAINT) },
    // 2026-12-11 (app B3): customers, complaints, services and AMC — the same rules as the web's menu.
    can(permissions, "customers", "view") && { key: "customers", icon: "business", label: t("Customers"), color: "#2e7d32", onPress: () => navigation.navigate(SCREENS.CUSTOMERS) },
    permissions !== null && {
      key: "complaints",
      icon: "alert-circle",
      label: isComplaintAssigner ? t("Complaints") : t("My complaints"),
      color: "#d84315",
      onPress: () => navigation.navigate(SCREENS.COMPLAINTS),
    },
    can(permissions, "services", "view") && { key: "services", icon: "list", label: t("My services"), color: "#1565c0", onPress: () => navigation.navigate(SCREENS.SERVICES) },
    can(permissions, "amc", "view") && { key: "amc", icon: "shield-checkmark", label: t("AMC"), color: "#00695c", onPress: () => navigation.navigate(SCREENS.AMC_LIST) },
    { key: "hours", icon: "time", label: t("My hours"), color: "teal", onPress: () => navigation.navigate(SCREENS.ATTENDANCE_HISTORY) },
    // 2026-12-11 (app parity B5): who leads my team and who else is on it.
    { key: "team", icon: "people", label: t("My team"), color: "#3949ab", onPress: () => navigation.navigate(SCREENS.MY_TEAM) },
    hasPayslips && { key: "payslips", icon: "document-text", label: t("Payslips"), color: "navy", onPress: () => navigation.navigate(SCREENS.PAYSLIPS) },
    { key: "notifications", icon: "notifications", label: t("Messages"), color: "orange", badge: unread, onPress: () => navigation.navigate(SCREENS.NOTIFICATIONS) },
    { key: "language", icon: "language", label: t("Language"), color: "blue", onPress: () => navigation.navigate(SCREENS.LANGUAGE) },
    {
      key: "voice",
      icon: voiceOn ? "volume-high" : "volume-mute",
      label: voiceOn ? t("Voice on") : t("Voice off"),
      color: voiceOn ? "green" : "grey",
      onPress: toggleVoice,
    },
    { key: "setup", icon: "shield-checkmark", label: t("Setup check"), color: "#00897b", onPress: () => navigation.navigate(SCREENS.SETUP_CHECK) },
    { key: "logout", icon: "log-out-outline", label: t("Log out"), color: "red", onPress: askSignOut },
  ].filter(Boolean);

  const rows = [];
  for (let index = 0; index < tiles.length; index += 2) rows.push(tiles.slice(index, index + 2));

  return (
    <Screen testID="field-me-screen">
      <FieldHeader icon="person" title={t("Me")} color="#546e7a" onBack={route?.params?.asTab ? undefined : () => navigation.goBack()} />

      <View style={styles.who}>
        <Ionicons name="person-circle" size={56} color={colors.brandNavy} />
        <View style={styles.whoText}>
          <Text style={styles.name} numberOfLines={1}>
            {user?.name}
          </Text>
          <Text style={styles.role}>{roleLabel(user?.role)}</Text>
        </View>
      </View>

      {rows.map((row) => (
        <View key={row.map((tile) => tile.key).join("-")} style={styles.row}>
          {row.map((tile) => (
            <BigTile
              key={tile.key}
              icon={tile.icon}
              label={tile.label}
              color={tile.color}
              badge={tile.badge}
              onPress={tile.onPress}
              iconSize={52}
              style={styles.tile}
              testID={`me-tile-${tile.key}`}
            />
          ))}
          {row.length === 1 ? <View style={styles.spacer} /> : null}
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  who: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginBottom: spacing.lg },
  whoText: { flex: 1 },
  name: { fontSize: 22, fontWeight: "800", color: colors.textPrimary },
  role: { fontSize: 16, color: colors.textSecondary },
  row: { flexDirection: "row", gap: spacing.md, marginBottom: spacing.md },
  tile: { minHeight: 140 },
  spacer: { flex: 1 },
});

export default FieldMeScreen;
