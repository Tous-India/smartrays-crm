import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import FormSection from "../../../components/FormSection";
import StickyFooter from "../../../components/StickyFooter";
import ListState from "../../../components/ListState";
import PrimaryButton from "../../../components/PrimaryButton";
import DateField from "../../../components/DateField";
import ErrorBanner from "../../../components/ErrorBanner";
import useServerData from "../../../hooks/useServerData";
import { assignComplaint, getComplaint, listComplaintAssignees } from "../api/complaintApi";
import { PRIORITIES } from "../complaints.utils";
import { messageFromError } from "../../../utils/apiError.utils";
import { startOfDay, toDateKey } from "../../../utils/date.utils";
import { colors, layout, radius, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";
import { confirmDone } from "../../../feedback/feedback";

/**
 * Assign / reassign a complaint (2026-10-23) — who goes, how urgent, which
 * day. Clear taps, no typing: a person from the staff list, one of four
 * priorities, Today / Tomorrow or a picked date. The server tells the
 * technician who assigned it.
 */
function plusDays(days) {
  const day = startOfDay(new Date());
  day.setDate(day.getDate() + days);
  return day;
}

function Choice({ label, selected, onPress, testID }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={[styles.choice, selected && styles.choiceSelected]}
      testID={testID}
    >
      <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>{label}</Text>
    </Pressable>
  );
}

function AssignComplaintScreen({ navigation, route }) {
  const { ticketId } = route.params;
  const complaint = useServerData(async () => (await getComplaint(ticketId)).data.data, { deps: [ticketId] });
  const people = useServerData(async () => (await listComplaintAssignees()).data.data, { initialData: [] });
  const [assignedToId, setAssignedToId] = useState(null);
  const [priority, setPriority] = useState("medium");
  const [visitDay, setVisitDay] = useState(null);
  const [problem, setProblem] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  // Start from what it has now, when reassigning.
  useEffect(() => {
    const record = complaint.data;
    if (!record) return;
    if (record.assignedTo) setAssignedToId(record.assignedTo._id);
    if (record.priority) setPriority(record.priority);
    if (record.visitDate) setVisitDay(new Date(`${record.visitDate}T00:00:00`));
  }, [complaint.data]);

  async function save() {
    if (!assignedToId) return setProblem(t("Choose who should go."));
    if (!visitDay) return setProblem(t("Choose a visit date."));
    setProblem(null);
    setIsSaving(true);
    try {
      await assignComplaint(ticketId, { assignedToId, priority, visitDate: toDateKey(visitDay) });
      navigation.goBack();
      confirmDone(t("Assigned"), { afterLeaving: true });
    } catch (error) {
      setProblem(messageFromError(error));
    } finally {
      setIsSaving(false);
    }
    return undefined;
  }

  const record = complaint.data;
  const isSameDay = (a, b) => Boolean(a && b) && toDateKey(a) === toDateKey(b);

  return (
    <Screen
      testID="assign-complaint-screen"
      footer={
        <StickyFooter>
          <ErrorBanner message={problem} testID="assign-error" />
          <PrimaryButton title={t("Assign")} icon="person-add" onPress={save} loading={isSaving} disabled={isSaving} testID="assign-save" />
        </StickyFooter>
      }
    >
      <ScreenHeader
        title={record?.assignedTo ? t("Reassign complaint") : t("Assign complaint")}
        subtitle={record ? `${record.number} · ${record.contactName || record.customer?.companyName || t("Customer")}` : undefined}
        onBack={() => navigation.goBack()}
      />

      <FormSection title={t("Who should go?")}>
        <ListState isLoading={people.isLoading} error={people.error} onRetry={people.refetch} isEmpty={(people.data || []).length === 0} emptyText={t("No staff found.")} skeleton="service" testID="assignees" />
        {(people.data || []).map((person, index) => {
          const selected = assignedToId === person._id;
          return (
            <Pressable
              key={person._id}
              onPress={() => setAssignedToId(person._id)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              style={({ pressed }) => [styles.person, index > 0 && styles.personDivider, pressed && styles.pressed]}
              testID={`assignee-${person._id}`}
            >
              <Text style={[typography.body, styles.personName, selected && styles.personNameSelected]}>{person.name}</Text>
              <Ionicons name={selected ? "radio-button-on" : "radio-button-off"} size={22} color={selected ? colors.brandNavy : colors.textSecondary} />
            </Pressable>
          );
        })}
      </FormSection>

      <FormSection title={t("Priority and visit")}>
        <Text style={[typography.label, styles.label]}>{t("Priority")}</Text>
        <View style={styles.row}>
          {PRIORITIES.map((p) => (
            <Choice key={p.value} label={t(p.label)} selected={priority === p.value} onPress={() => setPriority(p.value)} testID={`priority-${p.value}`} />
          ))}
        </View>

        <Text style={[typography.label, styles.label]}>{t("Visit date")}</Text>
        <View style={styles.row}>
          <Choice label={t("Today")} selected={isSameDay(visitDay, plusDays(0))} onPress={() => setVisitDay(plusDays(0))} testID="visit-today" />
          <Choice label={t("Tomorrow")} selected={isSameDay(visitDay, plusDays(1))} onPress={() => setVisitDay(plusDays(1))} testID="visit-tomorrow" />
        </View>
        <DateField label={t("Or pick a day")} value={visitDay} onChange={setVisitDay} minimumDate={plusDays(0)} testID="visit-pick" />
      </FormSection>

    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { marginBottom: spacing.sm },
  person: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm, minHeight: layout.listItem },
  personDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.cardBorder },
  personName: { flex: 1 },
  personNameSelected: { color: colors.brandNavy, fontWeight: "600" },
  pressed: { opacity: 0.85 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginBottom: spacing.lg },
  choice: {
    flexGrow: 1,
    minWidth: 72,
    minHeight: layout.minTap,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    backgroundColor: colors.card,
  },
  choiceSelected: { borderColor: colors.brandNavy, backgroundColor: colors.navyTint },
  choiceText: { ...typography.small, fontWeight: "500", color: colors.textPrimary },
  choiceTextSelected: { color: colors.brandNavy, fontWeight: "600" },
});

export default AssignComplaintScreen;
