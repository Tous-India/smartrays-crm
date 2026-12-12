import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { colors, radius, spacing, typography } from "../../../theme";

/**
 * The amount, typed on the number keys only (2026-12-08) — no phone
 * keyboard. Whole rupees (a bill's paise do not matter to a claim), at most 7
 * digits. The number shows above with the ₹ sign and Indian commas.
 * Restyled 2026-12-12 (app redesign v2): white keys with a thin outline.
 */
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "back"];
const MAX_DIGITS = 7;

/** "1,25,000" — Indian grouping, by hand (no dependence on the phone's Intl). */
export function indianGrouping(number) {
  const text = String(Math.trunc(Math.abs(Number(number) || 0)));
  const last3 = text.slice(-3);
  const rest = text.slice(0, -3);

  return rest ? `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${last3}` : last3;
}

export function formatRupees(digits) {
  return `₹ ${indianGrouping(digits || 0)}`;
}

function NumberPad({ value, onChange, testID }) {
  function press(key) {
    if (key === "back") {
      onChange(value.slice(0, -1));
      return;
    }

    if (key === "clear") {
      onChange("");
      return;
    }

    if (value.length >= MAX_DIGITS || (value === "" && key === "0")) {
      return;
    }

    onChange(value + key);
  }

  return (
    <View testID={testID}>
      <Text style={styles.amount} testID={testID ? `${testID}-amount` : undefined}>
        {formatRupees(value)}
      </Text>
      <View style={styles.keys}>
        {KEYS.map((key) => (
          <Pressable
            key={key}
            onPress={() => press(key)}
            accessibilityRole="button"
            accessibilityLabel={key === "back" ? "⌫" : key === "clear" ? "C" : key}
            style={({ pressed }) => [styles.key, key.length > 1 && styles.actionKey, pressed && styles.pressed]}
            testID={testID ? `${testID}-key-${key}` : undefined}
          >
            {key === "back" ? (
              <Ionicons name="backspace-outline" size={24} color={colors.brandNavy} />
            ) : key === "clear" ? (
              <Ionicons name="close-circle-outline" size={24} color={colors.brandNavy} />
            ) : (
              <Text style={styles.keyText}>{key}</Text>
            )}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  amount: { ...typography.display, textAlign: "center", marginBottom: spacing.md },
  keys: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: spacing.sm },
  key: {
    width: "31.5%",
    height: 56,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  actionKey: { backgroundColor: colors.page },
  pressed: { backgroundColor: colors.navyTint },
  keyText: { ...typography.title },
});

export default NumberPad;
