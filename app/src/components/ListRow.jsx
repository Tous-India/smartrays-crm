import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import { colors, layout, radius, spacing, typography } from "../theme";
import { t } from "../i18n";

/**
 * A settings-style row (2026-12-12, app redesign v2): a small navy icon in a
 * soft square, a title, an optional line under it, and on the right a value,
 * a count badge or a chip (`right`), then a chevron when the row opens
 * something. Never shorter than 56dp, the whole row is one tap target.
 *
 * Inside a ListGroup (`inGroup`) the row has no box of its own: the group is
 * the white card and rows are split by a thin line. On its own it is a card.
 * `danger` paints the icon and title red (Log out). One colour for icons —
 * the CRM navy — so a list never turns into a rainbow.
 */
function ListRow({ icon, title, subtitle, right, badge, onPress, danger = false, disabled = false, inGroup = false, first = false, testID, style, accessibilityLabel }) {
  const tint = danger ? colors.danger : colors.brandNavy;
  const body = (
    <>
      {icon ? (
        <View style={[styles.icon, danger && styles.iconDanger]}>
          <Ionicons name={icon} size={20} color={tint} />
        </View>
      ) : null}
      <View style={styles.text}>
        <Text style={[styles.title, danger && styles.titleDanger]} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {typeof right === "string" ? <Text style={styles.value}>{right}</Text> : right}
      {badge ? (
        <View style={styles.badge} accessibilityLabel={t("{count} new", { count: badge })}>
          <Text style={styles.badgeText}>{badge > 99 ? "99+" : badge}</Text>
        </View>
      ) : null}
      {onPress ? <Ionicons name="chevron-forward" size={20} color={colors.textMuted} /> : null}
    </>
  );

  const boxStyle = [styles.row, inGroup ? styles.inGroup : styles.alone, inGroup && !first && styles.divider, disabled && styles.disabled, style];

  if (!onPress) {
    return (
      <View style={boxStyle} testID={testID}>
        {body}
      </View>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={accessibilityLabel || (subtitle ? `${title}. ${subtitle}` : title)}
      android_ripple={{ color: colors.navyTint }}
      style={({ pressed }) => [...boxStyle, pressed && styles.pressed]}
      testID={testID}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: layout.listItem,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.card,
  },
  alone: { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.cardBorder, marginBottom: spacing.sm },
  inGroup: {},
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.cardBorder },
  pressed: { backgroundColor: colors.pressed },
  disabled: { opacity: 0.5 },
  icon: { width: 36, height: 36, borderRadius: radius.md, backgroundColor: colors.navyTint, alignItems: "center", justifyContent: "center" },
  iconDanger: { backgroundColor: colors.dangerBg },
  text: { flex: 1 },
  title: { ...typography.bodyStrong },
  titleDanger: { color: colors.danger },
  subtitle: { ...typography.small, marginTop: 2 },
  value: { ...typography.small },
  badge: { minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 6, backgroundColor: colors.danger, alignItems: "center", justifyContent: "center" },
  badgeText: { ...typography.caption, color: colors.textOnBrand, fontWeight: "700" },
});

export default ListRow;
