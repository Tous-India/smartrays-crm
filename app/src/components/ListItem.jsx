import ListRow from "./ListRow";

/**
 * One row in a list — since 2026-12-12 (app redesign v2) the settings-style
 * ListRow: a navy icon in a soft square, title, line under it, `right`, and
 * a chevron when the row opens something. `tone` is accepted for old
 * callers and no longer colours the icon (one colour for every icon; status
 * colours are for chips only).
 */
function ListItem({ icon, title, subtitle, right, onPress, testID, style }) {
  return <ListRow icon={icon} title={title} subtitle={subtitle} right={right} onPress={onPress} testID={testID} style={style} />;
}

export default ListItem;
