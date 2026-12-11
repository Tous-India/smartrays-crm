import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { colors, radius, spacing, typography } from "../../../theme";
import { INK, TONES } from "../../../theme/tones";
import { can, canAny } from "../../../hooks/useMyPermissions";
import { SCREENS } from "../../../constants/screens.constants";
import { canSeeProjects } from "../../money/projects.utils";
import { markT, t } from "../../../i18n";

/**
 * The CRM on the phone (2026-12-10, app redesign): one big tile per part of
 * the CRM this person may open — the same permissions as the web's sidebar
 * (admins see all). Later phases add their tiles to this list.
 */
export const SHORTCUTS = [
  { key: "leads", label: markT("Leads"), icon: "funnel", tone: "teal", screen: SCREENS.LEADS, allowed: (p) => can(p, "leads", "view") },
  { key: "customers", label: markT("Customers"), icon: "business", tone: "success", screen: SCREENS.CUSTOMERS, allowed: (p) => can(p, "customers", "view") },
  // Complaints live in the Services tab's stack, so the tile opens it there.
  {
    key: "complaints",
    label: markT("Complaints"),
    icon: "alert-circle",
    tone: "danger",
    screen: SCREENS.SERVICES_TAB,
    params: { screen: SCREENS.COMPLAINTS, initial: false },
    allowed: (p) => canAny(p, "complaints", ["assign", "view_all"]),
  },
  // Whoever sends people out (services.create) sees the day's visits.
  { key: "visits", label: markT("Site visits"), icon: "location", tone: "info", screen: SCREENS.SITE_VISITS, allowed: (p) => can(p, "services", "create") },
  // Money (phase D).
  { key: "payments", label: markT("Payments"), icon: "wallet", tone: "success", screen: SCREENS.PAYMENTS, allowed: (p) => can(p, "payments", "view") },
  {
    key: "expenses",
    label: markT("Expenses"),
    icon: "receipt",
    tone: "warning",
    screen: SCREENS.EXPENSES_OFFICE,
    allowed: (p) => canAny(p, "expenses", ["view_all", "view_team"]),
  },
  {
    key: "money",
    label: markT("Money In vs Out"),
    icon: "swap-vertical",
    tone: "progress",
    screen: SCREENS.MONEY,
    allowed: (p) => can(p, "expenses", "view_all") && can(p, "payments", "view"),
  },
  // Project money, read only (2026-12-11, owner Part 3).
  { key: "projects", label: markT("Projects"), icon: "construct", tone: "info", screen: SCREENS.PROJECTS, allowed: (p) => canSeeProjects(p) },
  // People (phase E).
  { key: "attendance", label: markT("Attendance"), icon: "time", tone: "success", screen: SCREENS.ATTENDANCE_OFFICE, allowed: (p) => canAny(p, "attendance", ["view_team", "view_all"]) },
  { key: "leave", label: markT("Leave requests"), icon: "calendar", tone: "accent", screen: SCREENS.LEAVE_APPROVALS, allowed: (p) => canAny(p, "leave", ["view_team", "view_all"]) },
  { key: "payroll", label: markT("Payroll"), icon: "cash", tone: "orange", screen: SCREENS.PAYROLL_OFFICE, allowed: (p) => can(p, "payroll", "run") },
  {
    key: "reports",
    label: markT("Reports"),
    icon: "bar-chart",
    tone: "progress",
    screen: SCREENS.REPORTS,
    allowed: (p) => can(p, "leads", "view") || canAny(p, "attendance", ["view_team", "view_all"]),
  },
];

export function visibleShortcuts(permissions) {
  return SHORTCUTS.filter((shortcut) => shortcut.allowed(permissions));
}

function WorkShortcuts({ permissions, onOpen }) {
  const shortcuts = visibleShortcuts(permissions);
  if (shortcuts.length === 0) return null;

  return (
    <View style={styles.wrap} testID="home-shortcuts">
      <Text style={[typography.label, styles.heading]}>{t("CRM")}</Text>
      <View style={styles.grid}>
        {shortcuts.map((shortcut) => {
          const tone = TONES[shortcut.tone];
          return (
            <Pressable
              key={shortcut.key}
              onPress={() => onOpen(shortcut.screen, shortcut.params)}
              accessibilityRole="button"
              accessibilityLabel={t(shortcut.label)}
              style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
              testID={`home-shortcut-${shortcut.key}`}
            >
              <View style={[styles.icon, { backgroundColor: tone.bg, borderColor: tone.border }]}>
                <Ionicons name={shortcut.icon} size={26} color={tone.fg} />
              </View>
              <Text style={[typography.body, styles.label]} numberOfLines={1}>
                {t(shortcut.label)}
              </Text>
              <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.lg },
  heading: { marginBottom: spacing.sm },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  tile: {
    flexGrow: 1,
    flexBasis: "45%",
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: INK[200],
    backgroundColor: "#ffffff",
  },
  pressed: { opacity: 0.85 },
  icon: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  label: { flex: 1, fontWeight: "700", color: colors.textPrimary },
});

export default WorkShortcuts;
