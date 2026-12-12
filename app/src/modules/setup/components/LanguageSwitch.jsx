import { Pressable, StyleSheet, Text, View } from "react-native";
import { LANGUAGES, chooseLanguage, useLanguage } from "../../../i18n";
import { colors, layout, radius, spacing, typography } from "../../../theme";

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

// 2026-12-12 (app redesign v2): a slim segmented pill — white, grey outline, the chosen side navy-tinted.
const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignSelf: "center",
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: radius.full,
    overflow: "hidden",
    backgroundColor: colors.card,
    marginBottom: spacing.lg,
  },
  option: { paddingHorizontal: spacing.xl, minHeight: layout.minTap, justifyContent: "center" },
  chosen: { backgroundColor: colors.navyTint },
  text: { ...typography.small, fontWeight: "500", color: colors.textSecondary },
  textChosen: { color: colors.brandNavy, fontWeight: "600" },
});

export default LanguageSwitch;
