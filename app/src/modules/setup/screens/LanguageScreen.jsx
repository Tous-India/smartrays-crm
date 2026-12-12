import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import { LANGUAGES, chooseLanguage, t, useLanguage } from "../../../i18n";
import { confirmDone } from "../../../feedback/feedback";
import { colors, layout, radius, spacing, typography } from "../../../theme";

/**
 * Me → Language (2026-12-08): two options, each written in its own
 * language so a person finds theirs without reading the other. The choice
 * is saved on the phone; the whole app redraws in it at once.
 * Restyled 2026-12-12 (app redesign v2): two option rows in one white card,
 * a radio on the right, the chosen one navy-tinted.
 */
const OPTIONS = [
  { value: LANGUAGES.HI, label: "हिंदी", sample: "चेक इन · काम · छुट्टी" },
  { value: LANGUAGES.EN, label: "English", sample: "Check In · Work · Leave" },
];

function LanguageScreen({ navigation }) {
  const language = useLanguage();

  function choose(value) {
    // Back first: a language change redraws the navigation from the route it is on.
    navigation.goBack();
    setTimeout(() => {
      chooseLanguage(value).then(() => confirmDone(t("Language changed"), { afterLeaving: true }));
    }, 50);
  }

  return (
    <Screen testID="language-screen">
      <ScreenHeader title={t("Language")} onBack={() => navigation.goBack()} />
      <View style={styles.card} accessibilityRole="radiogroup">
        {OPTIONS.map((option, index) => {
          const chosen = option.value === language;
          return (
            <Pressable
              key={option.value}
              onPress={() => choose(option.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected: chosen }}
              style={({ pressed }) => [styles.option, index > 0 && styles.divider, chosen && styles.chosen, pressed && styles.pressed]}
              testID={`language-${option.value}`}
            >
              <View style={styles.optionText}>
                <Text style={[styles.label, chosen && styles.labelChosen]}>{option.label}</Text>
                <Text style={styles.sample}>{option.sample}</Text>
              </View>
              <Ionicons name={chosen ? "radio-button-on" : "radio-button-off"} size={24} color={chosen ? colors.brandNavy : colors.textMuted} />
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.cardBorder, overflow: "hidden" },
  option: {
    minHeight: layout.listItem,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
    backgroundColor: colors.card,
  },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.cardBorder },
  chosen: { backgroundColor: colors.navyTint },
  pressed: { backgroundColor: colors.pressed },
  optionText: { flex: 1 },
  label: { ...typography.bodyStrong },
  labelChosen: { color: colors.brandNavy, fontWeight: "600" },
  sample: { ...typography.small, marginTop: 2 },
});

export default LanguageScreen;
