import { StyleSheet, Text, View } from "react-native";
import Avatar from "../../../components/Avatar";
import Chip from "../../../components/Chip";
import { roleLabel } from "../../../constants/roles.constants";
import { colors, radius, spacing, typography } from "../../../theme";

/**
 * Who is signed in, on top of Me (2026-12-12, app redesign v2): initials,
 * name, email, and the role as a neutral chip. `children` adds rows under it
 * (the office Me's department and manager).
 */
function ProfileCard({ user, children, testID = "me-profile" }) {
  return (
    <View style={styles.card} testID={testID}>
      <View style={styles.top}>
        <Avatar name={user?.name} size={56} />
        <View style={styles.text}>
          <Text style={styles.name} numberOfLines={1}>
            {user?.name}
          </Text>
          {user?.email ? (
            <Text style={styles.email} numberOfLines={1}>
              {user.email}
            </Text>
          ) : null}
          <Chip label={roleLabel(user?.role)} tone="neutral" style={styles.role} />
        </View>
      </View>
      {children ? <View style={styles.extra}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.cardBorder, padding: spacing.lg, marginBottom: spacing.xl },
  top: { flexDirection: "row", alignItems: "center", gap: spacing.lg },
  text: { flex: 1 },
  name: { ...typography.title },
  email: { ...typography.small },
  role: { marginTop: spacing.xs },
  extra: { marginTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.cardBorder, paddingTop: spacing.sm },
});

export default ProfileCard;
