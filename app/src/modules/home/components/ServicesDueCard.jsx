import { StyleSheet, Text, View } from "react-native";
import Card from "../../../components/Card";
import StatusPill from "../../../components/StatusPill";
import { SkeletonBlock } from "../../../components/Skeleton";
import { isDueToday, isOverdue, sortByUrgency } from "../../services/services.utils";
import { formatShortDate } from "../../../utils/date.utils";
import { messageFromError } from "../../../utils/apiError.utils";
import { colors, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";

/** How many of the to-do list the card lists before "and N more". */
const PREVIEW_COUNT = 3;

/**
 * "My Services due" under the shift card (app-plan.md §1.1, STEP 2): the
 * to-do services the server returned for the caller, overdue first, the
 * first few by title with their due date, and a count of the rest. Tapping
 * the card opens the Services tab. Its own loading, empty and error lines —
 * the shift card above must never wait on this.
 */
function ServicesDueCard({ services, isLoading, error, onOpen }) {
  const todo = sortByUrgency(services || []);
  // The counts belong to a list that loaded; a stale list behind an error
  // must not keep announcing "1 overdue".
  const showCounts = !isLoading && !error;
  const overdueCount = showCounts ? todo.filter((service) => isOverdue(service)).length : 0;
  const dueTodayCount = showCounts ? todo.filter((service) => isDueToday(service)).length : 0;

  return (
    <Card onPress={onOpen} testID="services-due-card">
      <View style={styles.headerRow}>
        <Text style={typography.label}>{t("My Services due")}</Text>
        {overdueCount > 0 ? <StatusPill label={t("{count} overdue", { count: overdueCount })} tone="danger" testID="services-due-overdue" /> : null}
        {overdueCount === 0 && dueTodayCount > 0 ? <StatusPill label={t("{count} due today", { count: dueTodayCount })} tone="warning" /> : null}
      </View>

      {isLoading ? (
        <View testID="services-due-loading">
          <SkeletonBlock width="62%" height={12} style={styles.line} />
          <SkeletonBlock width="45%" height={12} style={styles.line} />
        </View>
      ) : error ? (
        <Text style={[typography.small, styles.line, styles.danger]} testID="services-due-error">
          {messageFromError(error)}
        </Text>
      ) : todo.length === 0 ? (
        <Text style={[typography.subtitle, styles.line]} testID="services-due-empty">
          {t("Nothing assigned to you right now.")}
        </Text>
      ) : (
        <>
          {todo.slice(0, PREVIEW_COUNT).map((service) => (
            <View key={service._id} style={styles.row} testID={`services-due-row-${service._id}`}>
              <Text style={[typography.body, styles.title]} numberOfLines={1}>
                {service.title}
              </Text>
              <Text style={[typography.small, isOverdue(service) && styles.danger]}>
                {service.dueDate ? formatShortDate(service.dueDate) : t("no date")}
              </Text>
            </View>
          ))}
          {todo.length > PREVIEW_COUNT ? (
            <Text style={[typography.small, styles.line]}>{t("and {count} more · tap to see all", { count: todo.length - PREVIEW_COUNT })}</Text>
          ) : (
            <Text style={[typography.small, styles.line]}>{t("Tap to see all")}</Text>
          )}
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  line: { marginTop: spacing.sm },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.md, marginTop: spacing.sm },
  title: { flex: 1 },
  danger: { color: colors.danger },
});

export default ServicesDueCard;
