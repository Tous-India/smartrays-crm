import { Children, cloneElement, isValidElement } from "react";
import { StyleSheet, View } from "react-native";
import SectionTitle from "./SectionTitle";
import { colors, radius, spacing } from "../theme";

/**
 * A group of ListRows in one white card, like a phone's settings screen
 * (2026-12-12, app redesign v2): an optional heading above, rows split by
 * thin lines. Rows that are `null` / `false` (not allowed for this role) are
 * skipped; a group with no rows draws nothing.
 */
function ListGroup({ title, action, children, testID, style }) {
  const rows = Children.toArray(children).filter(isValidElement);
  if (rows.length === 0) return null;

  return (
    <View style={[styles.wrap, style]} testID={testID}>
      {title ? <SectionTitle title={title} action={action} /> : null}
      <View style={styles.card}>{rows.map((row, index) => cloneElement(row, { inGroup: true, first: index === 0 }))}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.xl },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    overflow: "hidden",
    shadowColor: "#101828",
    shadowOpacity: 0.05,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
});

export default ListGroup;
