import { StyleSheet, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { colors } from "../theme";

/**
 * The small picture on top of a setup or empty screen (2026-12-12, app
 * redesign v2): one navy line icon in two soft rings — calm, the same on
 * every screen, never a big coloured tile.
 */
function Illustration({ icon, size = 96, testID }) {
  const inner = Math.round(size * 0.66);

  return (
    <View style={[styles.outer, { width: size, height: size, borderRadius: size / 2 }]} testID={testID}>
      <View style={[styles.inner, { width: inner, height: inner, borderRadius: inner / 2 }]}>
        <Ionicons name={icon} size={Math.round(size * 0.34)} color={colors.brandNavy} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { backgroundColor: colors.navyTint, alignItems: "center", justifyContent: "center", alignSelf: "center" },
  inner: { backgroundColor: colors.navyTintStrong, alignItems: "center", justifyContent: "center" },
});

export default Illustration;
