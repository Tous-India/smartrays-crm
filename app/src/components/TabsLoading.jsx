import { ActivityIndicator, StyleSheet, View } from "react-native";
import { colors } from "../theme";

/**
 * Shown for the moment between sign-in and the permissions arriving
 * (2026-12-11): the tab bar is drawn once, with its final set of tabs.
 */
export default function TabsLoading() {
  return (
    <View style={styles.box} testID="tabs-loading">
      <ActivityIndicator size="large" color={colors.brandNavy} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.page },
});
