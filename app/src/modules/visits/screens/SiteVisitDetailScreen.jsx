import { Image, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import SectionTitle from "../../../components/SectionTitle";
import StatusPill from "../../../components/StatusPill";
import ListState from "../../../components/ListState";
import LinkText from "../../../components/LinkText";
import ContactButtons from "../../sales/components/ContactButtons";
import useServerData from "../../../hooks/useServerData";
import { getVisit } from "../api/visitApi";
import { NEW_LEAD_TAG, VISIT_STATUS_TONE, isLeadVisit, plainDistance, visitStatusLabel, visitTargetName, visitTargetPhone } from "../visits.utils";
import { surveyTargetOfVisit } from "../../survey/survey.utils";
import PrimaryButton from "../../../components/PrimaryButton";
import { SCREENS } from "../../../constants/screens.constants";
import { formatDate, formatTime } from "../../../utils/date.utils";
import { colors, radius, spacing, typography } from "../../../theme";
import { TONES } from "../../../theme/tones";
import { t } from "../../../i18n";

/**
 * One site visit, for the office (2026-12-10, app redesign phase C), read
 * only: who went, when they arrived and finished and how far from the site
 * each step was, the time on site, the notes and the photos. Tap a photo to
 * open it full size.
 */
function SiteVisitDetailScreen({ route, navigation }) {
  const { visitId } = route.params;
  const visit = useServerData(async () => (await getVisit(visitId)).data.data);
  const record = visit.data;

  if (!record) {
    return (
      <Screen testID="site-visit-detail-screen">
        <ScreenHeader title={t("Site visit")} onBack={() => navigation.goBack()} />
        <ListState isLoading={visit.isLoading} error={visit.error} onRetry={visit.refetch} isEmpty={false} testID="site-visit-detail" />
      </Screen>
    );
  }

  // A lead visit's `customer._id` is null (2026-12-11): the lead is `target`.
  const isLead = isLeadVisit(record);
  const targetId = record.target?._id || (isLead ? record.lead?._id : record.customer?._id) || null;
  const surveyTarget = surveyTargetOfVisit(record);

  const step = (evidence) =>
    evidence?.at
      ? `${formatTime(evidence.at)}${evidence.distanceMeters !== undefined && evidence.distanceMeters !== null ? ` · ${t("{distance} from the site", { distance: plainDistance(evidence.distanceMeters) })}` : ""}`
      : t("Not yet");
  const rows = [
    [t("Person"), record.assignee?.name],
    [t("Day"), record.dueDate ? formatDate(record.dueDate) : null],
    [t("Purpose"), record.purpose],
    [t("Site address"), record.siteAddress],
    [t("Arrived"), step(record.arrival)],
    [t("Done"), step(record.completion)],
    [t("Time on site"), record.minutesOnSite !== null && record.minutesOnSite !== undefined ? t("{minutes} min", { minutes: record.minutesOnSite }) : null],
    [t("Left the site at"), record.leftAt ? formatTime(record.leftAt) : null],
    [t("Notes"), record.notes || null],
  ].filter(([, value]) => value);

  return (
    <Screen onRefresh={visit.refetch} refreshing={visit.isRefreshing} testID="site-visit-detail-screen">
      <ScreenHeader title={visitTargetName(record) || t("Site visit")} subtitle={t("Site visit")} onBack={() => navigation.goBack()} />
      <Card>
        <View style={styles.pills}>
          <StatusPill label={visitStatusLabel(record.status)} tone={VISIT_STATUS_TONE[record.status]} testID="site-visit-status" />
          {isLead ? <StatusPill label={t(NEW_LEAD_TAG)} tone="info" testID="site-visit-lead" /> : null}
        </View>
        <ContactButtons phone={visitTargetPhone(record)} testID="site-visit" />
        {targetId ? (
          <LinkText
            title={isLead ? t("Open the lead") : t("Open the customer")}
            onPress={() =>
              isLead ? navigation.navigate(SCREENS.LEAD_DETAIL, { leadId: String(targetId) }) : navigation.navigate(SCREENS.CUSTOMER_DETAIL, { customerId: String(targetId) })
            }
            testID="site-visit-open-target"
          />
        ) : null}
      </Card>

      {record.completion?.at && surveyTarget ? (
        <PrimaryButton
          title={t("Fill site survey")}
          icon="clipboard"
          size="large"
          onPress={() => navigation.navigate(SCREENS.SITE_SURVEY, { visitId: record._id, ...surveyTarget })}
          style={styles.survey}
          testID="site-visit-survey"
        />
      ) : null}
      <Card>
        {rows.map(([label, value]) => (
          <View key={label} style={styles.detail}>
            <Text style={[typography.small, styles.label]}>{label}</Text>
            <Text style={[typography.body, styles.value, label === t("Left the site at") && styles.bad]}>{value}</Text>
          </View>
        ))}
      </Card>

      <SectionTitle title={t("Site photos ({count})", { count: record.photos?.length || 0 })} style={styles.section} />
      {record.photos?.length ? (
        <View style={styles.photos}>
          {record.photos.map((photo, index) => (
            <Pressable
              key={photo._id}
              onPress={() => Linking.openURL(photo.url)}
              accessibilityRole="imagebutton"
              accessibilityLabel={t("Open site photo {number}", { number: index + 1 })}
              testID={`site-visit-photo-${index}`}
            >
              <Image source={{ uri: photo.url }} style={styles.photo} />
              <Text style={[typography.small, styles.photoMeta]}>
                {formatTime(photo.takenAt)} · {plainDistance(photo.distanceMeters)}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <Text style={[typography.body, styles.label]}>{t("No photos yet.")}</Text>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pills: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  survey: { marginBottom: spacing.md },
  detail: { paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.cardBorder },
  label: { color: colors.textSecondary },
  value: { marginTop: 2 },
  bad: { color: TONES.danger.fg, fontWeight: "600" },
  section: { marginTop: spacing.md },
  photos: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  photo: { width: 150, height: 150, borderRadius: radius.md, backgroundColor: colors.pressed },
  photoMeta: { color: colors.textSecondary, marginTop: 2 },
});

export default SiteVisitDetailScreen;
