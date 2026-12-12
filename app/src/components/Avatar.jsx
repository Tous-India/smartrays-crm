import { StyleSheet, Text, View } from "react-native";
import { colors, typography } from "../theme";

/** A person's initials in a soft navy circle (2026-12-12, app redesign v2). */
export function initialsOf(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

function Avatar({ name, size = 40, testID }) {
  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2 }]} testID={testID}>
      <Text style={[styles.text, size >= 56 && styles.big]}>{initialsOf(name)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { backgroundColor: colors.navyTintStrong, alignItems: "center", justifyContent: "center" },
  text: { ...typography.small, color: colors.brandNavy, fontWeight: "700" },
  big: { ...typography.title, color: colors.brandNavy, fontWeight: "700" },
});

export default Avatar;
