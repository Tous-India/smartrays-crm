import { Pressable, StyleSheet, Text, View } from "react-native";
import { LANGUAGES, chooseLanguage, useLanguage } from "../../../i18n";
import { colors, spacing } from "../../../theme";

/**
 * हिंदी | English — the small two-way switch for the sign-in screen
 * (2026-12-08), each written in its own language.
 */
function LanguageSwitch() {
  const language = useLanguage();

  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {[
        { value: LANGUAGES.HI, label: "हिंदी" },
        { value: LANGUAGES.EN, label: "English" },
      ].map((option) => {
        const chosen = option.value === language;
        return (
          <Pressable
            key={option.value}
            onPress={() => chooseLanguage(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: chosen }}
            style={[styles.option, chosen && styles.chosen]}
            testID={`language-switch-${option.value}`}
          >
            <Text style={[styles.text, chosen && styles.textChosen]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignSelf: "center", borderWidth: 2, borderColor: colors.brandNavy, borderRadius: 14, overflow: "hidden", marginBottom: spacing.lg },
  option: { paddingHorizontal: spacing.xl, paddingVertical: spacing.sm, minHeight: 48, justifyContent: "center" },
  chosen: { backgroundColor: colors.brandNavy },
  text: { fontSize: 18, fontWeight: "800", color: colors.brandNavy },
  textChosen: { color: colors.textOnBrand },
});

export default LanguageSwitch;
