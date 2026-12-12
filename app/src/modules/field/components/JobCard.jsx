import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Card from "../../../components/Card";
import Chip from "../../../components/Chip";
import Button from "../../../components/Button";
import { JOB_KINDS, JOB_STEPS, telUrl } from "../field.utils";
import { NEW_LEAD_TAG } from "../../visits/visits.utils";
import { t } from "../../../i18n";
import { colors, layout, radius, spacing, typography } from "../../../theme";
import { TONES } from "../../../theme/tones";

/**
 * One job in full (review 12 Dec — moved off the Work list onto the job's
 * own screen): what and where, Call and Map, the steps before the end
 * (On the way → Working), and "Mark done", which the screen confirms before
 * anything is sent — so it can't be tapped by mistake. Which steps a job has
 * is field.utils.js's (the server's own steps) — unchanged.
 */
export const STEP_LOOK = {
  [JOB_STEPS.ON_THE_WAY]: { icon: "car-outline", label: () => t("On the way") },
  [JOB_STEPS.WORKING]: { icon: "construct-outline", label: () => t("Working") },
  [JOB_STEPS.DONE]: { icon: "checkmark-circle-outline", label: () => t("Done") },
};
export const STEP_INDEX = { [JOB_STEPS.ON_THE_WAY]: 1, [JOB_STEPS.WORKING]: 2, [JOB_STEPS.DONE]: 3 };
export const KIND_LOOK = {
  [JOB_KINDS.COMPLAINT]: { icon: "construct-outline", label: () => t("Complaint") },
  [JOB_KINDS.VISIT]: { icon: "home-outline", label: () => t("Site visit") },
  [JOB_KINDS.SERVICE]: { icon: "list-outline", label: () => t("Service") },
};

/** A job's status chip on lists, from the step it has reached. */
export function jobChip(job) {
  if (job.stepIndex >= 2) return { label: t("Working"), tone: "warning" };
  if (job.stepIndex === 1) return { label: t("On the way"), tone: "progress" };
  return { label: t("To do"), tone: "info" };
}

function JobCard({ job, busyKey, onStep, onMarkDone, onSurvey, onDetails }) {
  const kind = KIND_LOOK[job.kind] || KIND_LOOK[JOB_KINDS.SERVICE];
  const nextStep = job.steps.find((step) => job.stepIndex < STEP_INDEX[step]);
  const walkSteps = job.steps.filter((step) => step !== JOB_STEPS.DONE);
  const canFinish = job.steps.includes(JOB_STEPS.DONE) && job.stepIndex < STEP_INDEX[JOB_STEPS.DONE];

  return (
    <Card testID={`job-${job.key}`}>
      <View style={styles.top}>
        <View style={styles.kindIcon}>
          <Ionicons name={kind.icon} size={20} color={colors.brandNavy} />
        </View>
        <View style={styles.who}>
          <Text style={styles.title} numberOfLines={2}>
            {job.title}
          </Text>
          {job.detail ? (
            <Text style={styles.detail} numberOfLines={2}>
              {job.detail}
            </Text>
          ) : null}
          <View style={styles.chips}>
            <Chip label={kind.label()} tone="neutral" />
            {job.isLead ? <Chip label={t(NEW_LEAD_TAG)} tone="info" testID={`job-lead-${job.key}`} /> : null}
          </View>
        </View>
      </View>

      {job.phone || job.mapUrl ? (
        <View style={styles.contactRow}>
          {job.phone ? (
            <Button title={t("Call")} icon="call-outline" variant="secondary" onPress={() => Linking.openURL(telUrl(job.phone))} style={styles.flex} testID={`job-call-${job.key}`} />
          ) : null}
          {job.mapUrl ? (
            <Button title={t("Map")} icon="navigate-outline" variant="secondary" onPress={() => Linking.openURL(job.mapUrl)} style={styles.flex} testID={`job-map-${job.key}`} />
          ) : null}
        </View>
      ) : null}

      {walkSteps.length > 0 ? (
      <View style={styles.steps}>
        {walkSteps.map((step) => {
          const look = STEP_LOOK[step];
          const reached = job.stepIndex >= STEP_INDEX[step];
          const busy = busyKey === `${job.key}-${step}`;
          // Forward only: a step already reached is shown done and cannot be pressed again.
          const disabled = reached || busyKey !== null;
          const isNext = step === nextStep;

          return (
            <Pressable
              key={step}
              onPress={() => onStep(step)}
              disabled={disabled}
              accessibilityRole="button"
              accessibilityLabel={look.label()}
              accessibilityState={{ disabled, selected: reached }}
              style={({ pressed }) => [
                styles.step,
                isNext && styles.stepNext,
                reached && styles.stepReached,
                pressed && styles.pressed,
                !reached && busyKey !== null && !busy && styles.dim,
              ]}
              testID={`job-step-${step}-${job.key}`}
            >
              {busy ? (
                <ActivityIndicator size="small" color={isNext ? colors.textOnBrand : colors.brandNavy} />
              ) : (
                <Ionicons name={reached ? "checkmark-circle" : look.icon} size={20} color={reached ? TONES.success.fg : isNext ? colors.textOnBrand : colors.brandNavy} />
              )}
              <Text style={[styles.stepText, isNext && styles.stepTextNext, reached && styles.stepTextReached]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                {look.label()}
              </Text>
            </Pressable>
          );
        })}
      </View>
      ) : null}

      {canFinish ? (
        <Button
          title={t("Mark done")}
          icon="checkmark-circle-outline"
          variant={nextStep === JOB_STEPS.DONE ? "primary" : "secondary"}
          onPress={onMarkDone}
          disabled={busyKey !== null}
          loading={busyKey === `${job.key}-${JOB_STEPS.DONE}`}
          style={styles.markDone}
          testID={`job-step-done-${job.key}`}
        />
      ) : null}

      {onSurvey || onDetails ? (
        <View style={styles.contactRow}>
          {onSurvey ? <Button title={t("Fill site survey")} icon="clipboard-outline" variant="secondary" onPress={onSurvey} style={styles.flex} testID={`job-survey-${job.key}`} /> : null}
          {onDetails ? <Button title={t("Details")} icon="document-text-outline" variant="ghost" onPress={onDetails} style={styles.flex} testID={`job-details-${job.key}`} /> : null}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", gap: spacing.md, alignItems: "flex-start" },
  kindIcon: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.navyTint, alignItems: "center", justifyContent: "center" },
  who: { flex: 1 },
  title: { ...typography.heading },
  detail: { ...typography.small, marginTop: 2 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs, marginTop: spacing.sm },
  contactRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
  flex: { flex: 1 },
  steps: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
  step: {
    flex: 1,
    minHeight: layout.minTap,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: spacing.xs,
  },
  stepNext: { backgroundColor: colors.action, borderColor: colors.action },
  stepReached: { backgroundColor: colors.page, borderColor: colors.cardBorder },
  stepText: { ...typography.small, color: colors.brandNavy, fontWeight: "600", flexShrink: 1 },
  stepTextNext: { color: colors.textOnBrand },
  stepTextReached: { color: colors.textSecondary },
  rowAction: { ...typography.small, color: colors.brandNavy, fontWeight: "600" },
  markDone: { marginTop: spacing.md },
  pressed: { opacity: 0.85 },
  dim: { opacity: 0.5 },
});

export default JobCard;
