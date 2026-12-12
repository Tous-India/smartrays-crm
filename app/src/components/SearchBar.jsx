import { Pressable, StyleSheet, TextInput, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { colors, layout, radius, spacing, typography } from "../theme";
import { t } from "../i18n";

/**
 * The search box on top of a list (2026-12-12, app redesign v2): a
 * magnifier, the words, and a clear (×) button once something is typed.
 * 48dp tall, white, the CRM's thin outline.
 */
function SearchBar({ value, onChangeText, placeholder, testID, style, ...inputProps }) {
  return (
    <View style={[styles.box, style]}>
      <Ionicons name="search" size={20} color={colors.textSecondary} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder || t("Search")}
        placeholderTextColor={colors.textMuted}
        style={styles.input}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        testID={testID}
        {...inputProps}
      />
      {value ? (
        <Pressable onPress={() => onChangeText("")} accessibilityRole="button" accessibilityLabel={t("Clear")} hitSlop={8} style={styles.clear} testID={testID ? `${testID}-clear` : undefined}>
          <Ionicons name="close-circle" size={20} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: layout.minTap,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    backgroundColor: colors.card,
    marginBottom: spacing.md,
  },
  input: { ...typography.body, flex: 1, paddingVertical: spacing.sm },
  clear: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
});

export default SearchBar;
