import { Image, StyleSheet, View } from "react-native";
import NotificationBell from "../modules/notifications/components/NotificationBell";
import { colors, layout, spacing } from "../theme";

const logo = require("../assets/logo-horizontal.png");

/**
 * The compact top bar on every tab (2026-12-12, app redesign v2, owner's
 * spec): white, 56dp, the CRM's colour logo on the left and the bell with
 * the unread count on the right, the CRM's thin line under it. `topInset`
 * is the status bar's height, so the bar starts below it.
 */
function AppHeader({ unread = 0, onBell, topInset = 0, testID = "app-header" }) {
  return (
    <View style={[styles.bar, { paddingTop: topInset }]} testID={testID}>
      <View style={styles.row}>
        <Image source={logo} style={styles.logo} resizeMode="contain" accessibilityLabel="Smartrays" />
        <View style={styles.actions}>
          <NotificationBell unread={unread} onPress={onBell} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.cardBorder },
  row: { height: layout.appHeader, flexDirection: "row", alignItems: "center", paddingLeft: spacing.lg, paddingRight: spacing.sm },
  logo: { width: 112, height: 30 },
  actions: { marginLeft: "auto", flexDirection: "row", alignItems: "center" },
});

export default AppHeader;
