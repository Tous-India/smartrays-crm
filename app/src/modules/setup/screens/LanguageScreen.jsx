import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Screen from "../../../components/Screen";
import FieldHeader from "../../field/components/FieldHeader";
import { LANGUAGES, chooseLanguage, t, useLanguage } from "../../../i18n";
import { confirmDone } from "../../../feedback/feedback";
import { colors, spacing } from "../../../theme";

/**
 * Me → Language (2026-12-08): two big buttons, each written in its own
 * language so a person finds theirs without reading the other. The choice
 * is saved on the phone; the whole app redraws in it at once.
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
      <FieldHeader icon="language" title={t("Language")} color="#1565c0" onBack={() => navigation.goBack()} />
      <View style={styles.options}>
        {OPTIONS.map((option) => {
          const chosen = option.value === language;
          return (
            <Pressable
              key={option.value}
              onPress={() => choose(option.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected: chosen }}
              style={[styles.option, chosen && styles.chosen]}
              testID={`language-${option.value}`}
            >
              <View style={styles.optionText}>
                <Text style={[styles.label, chosen && styles.onColour]}>{option.label}</Text>
                <Text style={[styles.sample, chosen && styles.onColour]}>{option.sample}</Text>
              </View>
              <Ionicons name={chosen ? "checkmark-circle" : "ellipse-outline"} size={44} color={chosen ? colors.textOnBrand : colors.brandNavy} />
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  options: { gap: spacing.lg },
  option: {
    minHeight: 112,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: colors.brandNavy,
    backgroundColor: colors.card,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
  },
  chosen: { backgroundColor: colors.brandNavy },
  optionText: { flex: 1 },
  label: { fontSize: 34, fontWeight: "800", color: colors.brandNavy },
  sample: { fontSize: 16, color: colors.textSecondary, marginTop: 4 },
  onColour: { color: colors.textOnBrand },
});

export default LanguageScreen;
