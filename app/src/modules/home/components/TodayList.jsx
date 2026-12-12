import ListGroup from "../../../components/ListGroup";
import ListRow from "../../../components/ListRow";
import Chip from "../../../components/Chip";
import SectionTitle from "../../../components/SectionTitle";
import EmptyState from "../../../components/EmptyState";
import { GenericSkeletonRow } from "../../../components/Skeleton";
import { t } from "../../../i18n";

/**
 * Home's "Today" (2026-12-12, app redesign v2, owner's spec): a section
 * title with "View all", then list rows — icon, title, a line under it, a
 * status chip and a chevron — for today's services, complaints and
 * follow-ups. `rows`: [{ key, icon, title, subtitle, chip: { label, tone }, onPress, testID }].
 */
function TodayList({ rows, isLoading = false, emptyText, onViewAll, limit = 4, testID = "home-today" }) {
  const shown = (rows || []).slice(0, limit);
  const action = onViewAll ? { label: t("View all"), onPress: onViewAll, testID: `${testID}-view-all` } : undefined;

  if (isLoading && shown.length === 0) {
    return (
      <>
        <SectionTitle title={t("Today")} />
        <GenericSkeletonRow />
      </>
    );
  }

  if (shown.length === 0) {
    return (
      <>
        <SectionTitle title={t("Today")} action={action} />
        <EmptyState icon="checkmark-done-outline" text={emptyText || t("Nothing for today")} compact testID={`${testID}-empty`} />
      </>
    );
  }

  return (
    <ListGroup title={t("Today")} action={action} testID={testID}>
      {shown.map((row) => (
        <ListRow
          key={row.key}
          icon={row.icon}
          title={row.title}
          subtitle={row.subtitle}
          right={row.chip ? <Chip label={row.chip.label} tone={row.chip.tone} /> : null}
          onPress={row.onPress}
          testID={row.testID}
        />
      ))}
    </ListGroup>
  );
}

export default TodayList;
