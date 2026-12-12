import { StyleSheet, Text } from "react-native";
import { APP_BUILD, APP_VERSION } from "../../../constants/appVersion";
import { spacing, typography } from "../../../theme";
import { t } from "../../../i18n";

/** The app's version at the bottom of Me (2026-12-12, app redesign v2) — what support asks first. */
function AppVersionLine() {
  return (
    <Text style={styles.line} testID="me-app-version">
      {t("Smartrays CRM · version {version} ({build})", { version: APP_VERSION, build: APP_BUILD })}
    </Text>
  );
}

const styles = StyleSheet.create({
  line: { ...typography.caption, textAlign: "center", marginTop: spacing.sm, marginBottom: spacing.lg },
});

export default AppVersionLine;
