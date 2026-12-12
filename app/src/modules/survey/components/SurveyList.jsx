import { StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Card from "../../../components/Card";
import SectionTitle from "../../../components/SectionTitle";
import ListState from "../../../components/ListState";
import PrimaryButton from "../../../components/PrimaryButton";
import useServerData from "../../../hooks/useServerData";
import useSessionStore from "../../../store/sessionStore";
import { ROLES } from "../../../constants/roles.constants";
import { SCREENS } from "../../../constants/screens.constants";
import { listSiteSurveys } from "../api/siteSurveyApi";
import { choiceLabel } from "../survey.utils";
import { formatDate } from "../../../utils/date.utils";
import { colors, radius, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";

/**
 * The "Site surveys" part of a lead or customer screen (2026-12-11): every
 * survey on it, newest first; tap one to open it (changeable when the server
 * says `canEdit`). "New survey" is for the admin and managers — field staff
 * fill theirs from the visit. Reloads when the screen comes back into view,
 * so a survey just saved shows at once.
 *
 * `target` is `{ leadId }` or `{ customerId }`, plus `name`, `phone`,
 * `address` to start a new survey with.
 */
function SurveyList({ target, navigation, testID = "surveys" }) {
  const role = useSessionStore((state) => state.user?.role);
  const filter = target.leadId ? { leadId: target.leadId } : { customerId: target.customerId };
  const surveys = useServerData(async () => (await listSiteSurveys(filter)).data.data || [], { initialData: [], deps: [filter.leadId, filter.customerId] });
  const rows = Array.isArray(surveys.data) ? surveys.data : [];
  const canStart = role === ROLES.ADMIN || role === ROLES.MANAGER;

  return (
    <View testID={testID}>
      <SectionTitle title={t("Site surveys")} style={styles.section} />
      <ListState
        isLoading={surveys.isLoading}
        error={surveys.error}
        onRetry={surveys.refetch}
        isEmpty={rows.length === 0}
        emptyText={t("No site survey yet.")}
        skeletonCount={1}
        testID={`${testID}-list`}
      />
      {rows.map((survey) => (
        <Card key={survey._id} onPress={() => navigation.navigate(SCREENS.SITE_SURVEY, { surveyId: survey._id })} testID={`${testID}-row-${survey._id}`}>
          <View style={styles.row}>
            <View style={styles.icon}>
              <Ionicons name="clipboard-outline" size={20} color={colors.brandNavy} />
            </View>
            <View style={styles.text}>
              <Text style={typography.bodyStrong}>
                {formatDate(survey.surveyDate)} · {choiceLabel("systemType", survey.systemType)}
              </Text>
              <Text style={[typography.small, styles.sub]} numberOfLines={2}>
                {[
                  survey.proposedCapacityKw !== null && survey.proposedCapacityKw !== undefined ? t("{kw} kW proposed", { kw: survey.proposedCapacityKw }) : null,
                  survey.createdBy?.name ? t("by {name}", { name: survey.createdBy.name }) : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
            </View>
            <Ionicons name={survey.canEdit ? "create-outline" : "eye-outline"} size={20} color={colors.textSecondary} />
          </View>
        </Card>
      ))}
      {canStart && !surveys.isLoading && !surveys.error ? (
        <PrimaryButton
          title={t("New site survey")}
          icon="add-circle-outline"
          onPress={() => navigation.navigate(SCREENS.SITE_SURVEY, { ...filter, name: target.name, phone: target.phone, address: target.address })}
          style={styles.button}
          testID={`${testID}-new`}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: spacing.md },
  icon: { width: 36, height: 36, borderRadius: radius.md, backgroundColor: colors.navyTint, alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  text: { flex: 1 },
  sub: { marginTop: 2, color: colors.textSecondary },
  button: { marginTop: spacing.sm },
});

export default SurveyList;
