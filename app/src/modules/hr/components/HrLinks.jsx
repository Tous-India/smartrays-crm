import { StyleSheet, Text, View } from "react-native";
import ListItem from "../../../components/ListItem";
import { can, canAny } from "../../../hooks/useMyPermissions";
import { SCREENS } from "../../../constants/screens.constants";
import { spacing, typography } from "../../../theme";
import { markT, t } from "../../../i18n";

const VIEW = ["view_team", "view_all"];

/**
 * Team & HR, one tap from the Team tab (2026-12-11, app parity B5): the
 * day's attendance (with the admin's decisions), people, leave requests and
 * payroll — each only when the server's permissions allow it, the same
 * grants as the web's sidebar. Payroll opens the existing payroll screen
 * (the accountant's Money tab owns it); nothing is duplicated here.
 */
export const HR_LINKS = [
  {
    key: "attendance",
    icon: "time",
    tone: "success",
    title: markT("Attendance"),
    subtitle: markT("Who is in today — lates, marks, comp-offs"),
    screen: SCREENS.ATTENDANCE_OFFICE,
    allowed: (p) => canAny(p, "attendance", VIEW),
  },
  {
    key: "people",
    icon: "people",
    tone: "info",
    title: markT("People"),
    subtitle: markT("Each person's details"),
    screen: SCREENS.USERS,
    allowed: (p) => canAny(p, "users", VIEW),
  },
  {
    key: "leave",
    icon: "calendar",
    tone: "accent",
    title: markT("Leave requests"),
    subtitle: markT("Approve or decline"),
    screen: SCREENS.LEAVE_APPROVALS,
    allowed: (p) => canAny(p, "leave", VIEW),
  },
  {
    key: "payroll",
    icon: "cash",
    tone: "orange",
    title: markT("Payroll"),
    subtitle: markT("Each month's pay"),
    screen: SCREENS.PAYROLL_OFFICE,
    allowed: (p) => can(p, "payroll", "run"),
  },
];

export function visibleHrLinks(permissions) {
  return HR_LINKS.filter((link) => link.allowed(permissions));
}

function HrLinks({ permissions, onOpen }) {
  const links = visibleHrLinks(permissions);
  if (links.length === 0) return null;

  return (
    <View style={styles.wrap} testID="hr-links">
      <Text style={[typography.label, styles.heading]}>{t("Team & HR")}</Text>
      {links.map((link) => (
        <ListItem key={link.key} icon={link.icon} tone={link.tone} title={t(link.title)} subtitle={t(link.subtitle)} onPress={() => onOpen(link.screen)} testID={`hr-link-${link.key}`} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.lg },
  heading: { marginBottom: spacing.sm },
});

export default HrLinks;
