import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { colors, layout, typography } from "../../../theme";
import { t } from "../../../i18n";

/** The bell at the top of Home (2026-10-23): unread count, opens the notifications list. */
function NotificationBell({ unread, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={unread > 0 ? t("Notifications, {count} unread", { count: unread }) : t("Notifications")}
      hitSlop={8}
      style={styles.bell}
      testID="notification-bell"
    >
      <Ionicons name="notifications-outline" size={24} color={colors.brandNavy} />
      {unread > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.count} testID="notification-bell-count">
            {unread > 9 ? "9+" : String(unread)}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bell: { width: layout.minTap, height: layout.minTap, alignItems: "center", justifyContent: "center" },
  badge: {
    position: "absolute",
    top: 4,
    right: 2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: colors.danger,
    alignItems: "center",
    justifyContent: "center",
  },
  count: { ...typography.caption, color: colors.textOnBrand, fontWeight: "700" },
});

export default NotificationBell;
