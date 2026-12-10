import { Image, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import StatusPill from "../../../components/StatusPill";
import ListState from "../../../components/ListState";
import ContactButtons from "../../sales/components/ContactButtons";
import useServerData from "../../../hooks/useServerData";
import { getVisit } from "../api/visitApi";
import { VISIT_STATUS_TONE, plainDistance, visitStatusLabel } from "../visits.utils";
import { formatDate, formatTime } from "../../../utils/date.utils";
import { colors, radius, spacing, typography } from "../../../theme";
import { INK, TONES } from "../../../theme/tones";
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
      <ScreenHeader title={record.customer?.companyName || t("Site visit")} subtitle={t("Site visit")} onBack={() => navigation.goBack()} />
      <Card>
        <StatusPill label={visitStatusLabel(record.status)} tone={VISIT_STATUS_TONE[record.status]} testID="site-visit-status" />
        <ContactButtons phone={record.customer?.phone} testID="site-visit" />
      </Card>
      <Card>
        {rows.map(([label, value]) => (
          <View key={label} style={styles.detail}>
            <Text style={[typography.small, styles.label]}>{label}</Text>
            <Text style={[typography.body, styles.value, label === t("Left the site at") && styles.bad]}>{value}</Text>
          </View>
        ))}
      </Card>

      <Text style={[typography.label, styles.section]}>{t("Site photos ({count})", { count: record.photos?.length || 0 })}</Text>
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
  detail: { paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: INK[200] },
  label: { color: colors.textSecondary },
  value: { marginTop: 2 },
  bad: { color: TONES.danger.fg, fontWeight: "700" },
  section: { marginTop: spacing.lg, marginBottom: spacing.sm },
  photos: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  photo: { width: 150, height: 150, borderRadius: radius.md, backgroundColor: INK[100] },
  photoMeta: { color: colors.textSecondary, marginTop: 2 },
});

export default SiteVisitDetailScreen;
