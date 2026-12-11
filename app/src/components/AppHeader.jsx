import { Image, Pressable, StyleSheet, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import NotificationBell from "../modules/notifications/components/NotificationBell";
import { colors, layout, spacing } from "../theme";
import { t } from "../i18n";

const logo = require("../assets/logo-horizontal.png");

/**
 * The top bar on every tab (2026-12-11, redesign B1): the colour logo on
 * the left — the same one the CRM's sidebar shows — and on the right the
 * bell with the unread count, plus (when Me is not a tab of its own) a
 * person button that opens Me. White, with the CRM's thin ink line under it.
 * `topInset` is the status bar's height, so the bar starts below it.
 */
function AppHeader({ unread = 0, onBell, onMe, topInset = 0, testID = "app-header" }) {
  return (
    <View style={[styles.bar, { paddingTop: topInset }]} testID={testID}>
      <View style={styles.row}>
        <Image source={logo} style={styles.logo} resizeMode="contain" accessibilityLabel="Smartrays" />
        <View style={styles.actions}>
          <NotificationBell unread={unread} onPress={onBell} />
          {onMe ? (
            <Pressable onPress={onMe} accessibilityRole="button" accessibilityLabel={t("Me")} style={styles.me} testID="app-header-me">
              <Ionicons name="person-circle-outline" size={30} color={colors.brandNavy} />
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.cardBorder },
  row: { height: layout.appHeader, flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.lg },
  logo: { width: 132, height: 36 },
  actions: { marginLeft: "auto", flexDirection: "row", alignItems: "center", gap: spacing.xs },
  me: { width: layout.minTap, height: layout.minTap, alignItems: "center", justifyContent: "center" },
});

export default AppHeader;
