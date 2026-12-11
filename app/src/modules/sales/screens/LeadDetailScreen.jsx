import { useRef, useState } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import StatusPill from "../../../components/StatusPill";
import ListState from "../../../components/ListState";
import TextField from "../../../components/TextField";
import DateField from "../../../components/DateField";
import BottomSheet from "../../../components/BottomSheet";
import PrimaryButton from "../../../components/PrimaryButton";
import Button from "../../../components/Button";
import ChoiceChips from "../../../components/ChoiceChips";
import TimeField from "../../leave/components/TimeField";
import ContactButtons from "../components/ContactButtons";
import PersonPicker from "../components/PersonPicker";
import SurveyList from "../../survey/components/SurveyList";
import useServerData from "../../../hooks/useServerData";
import useMyPermissions, { can } from "../../../hooks/useMyPermissions";
import useUserDirectory from "../../../hooks/useUserDirectory";
import useSessionStore from "../../../store/sessionStore";
import { changeLeadStatus, getLead, listLeadCalls, logLeadCall, toggleLeadHot, updateLead } from "../api/salesApi";
import { newRequestKey } from "../../../api/sendOnce";
import {
  CALL_OUTCOMES,
  LEAD_STATUSES,
  callOutcomeLabel,
  callOutcomeTone,
  canAssignOwner,
  canConvertLead,
  clientTypeLabel,
  connectionTypeLabel,
  crmUrl,
  followUpIso,
  followUpState,
  formatFollowUp,
  leadStatusLabel,
  leadStatusTone,
  leadTimeline,
  leadTitle,
  roofTypeLabel,
  siteSurveyStatusLabel,
  timeKeyOf,
} from "../sales.utils";
import { formatAmount } from "../../expenses/expenses.utils";
import { confirmDone, showProblem } from "../../../feedback/feedback";
import { messageFromError } from "../../../utils/apiError.utils";
import { formatDate, formatTime, startOfDay } from "../../../utils/date.utils";
import { SCREENS } from "../../../constants/screens.constants";
import { colors, radius, spacing, typography } from "../../../theme";
import { INK, TONES } from "../../../theme/tones";
import { markT, t } from "../../../i18n";

// The follow-up sheet's one-tap days.
const QUICK_DAYS = [
  { value: "0", label: markT("Today") },
  { value: "1", label: markT("Tomorrow") },
  { value: "3", label: markT("In 3 days") },
  { value: "7", label: markT("Next week") },
];

function dayFromNow(days) {
  const day = startOfDay(new Date());
  day.setDate(day.getDate() + days);
  return day;
}

/**
 * One lead (2026-12-10, app redesign phase B): who, how to reach them, the
 * follow-up, and the calls so far. With leads.edit: change the stage (Not
 * eligible asks why, as the server requires), mark it hot, and log a call —
 * after tapping Call, the app asks how the call went.
 *
 * 2026-12-11 (app parity B2): everything the web's lead page does that fits a
 * phone — set the next follow-up (date, time, note), edit the notes, edit
 * the whole lead, assign the owner (not a sales associate, as on the web),
 * convert to a customer (Won goes through it, as on the web), assign a site
 * visit (services.create), and the activity timeline. Deleting a lead stays
 * in the CRM ("Open in CRM").
 */
function LeadDetailScreen({ route, navigation }) {
  const { leadId } = route.params;
  const { permissions } = useMyPermissions();
  const role = useSessionStore((state) => state.user?.role);
  const { users, nameById } = useUserDirectory();
  const canEdit = can(permissions, "leads", "edit");
  const mayConvert = canConvertLead(permissions);
  const mayAssignVisit = can(permissions, "services", "create");
  const mayAssignOwner = canEdit && canAssignOwner(role);

  const lead = useServerData(async () => (await getLead(leadId)).data.data);
  const calls = useServerData(async () => (await listLeadCalls(leadId)).data.data, { initialData: [] });

  // "status" | "call" | "followUp" | "notes" | "owner" | null
  const [sheet, setSheet] = useState(null);
  const [nextStatus, setNextStatus] = useState(null);
  const [lostReason, setLostReason] = useState("");
  const [outcome, setOutcome] = useState(null);
  const [callNotes, setCallNotes] = useState("");
  const [followDay, setFollowDay] = useState(null);
  const [followTime, setFollowTime] = useState("10:00");
  const [followNote, setFollowNote] = useState("");
  const [notesText, setNotesText] = useState("");
  const [ownerId, setOwnerId] = useState(null);
  const [busy, setBusy] = useState(false);
  const callKey = useRef(null);

  const record = lead.data;
  const converted = Boolean(record?.convertedCustomerId);

  const refresh = () => {
    lead.refetch();
    calls.refetch();
  };

  const openStatus = () => {
    setNextStatus(record.status);
    setLostReason(record.lostReason || "");
    setSheet("status");
  };

  const openCallLog = () => {
    setOutcome(null);
    setCallNotes("");
    callKey.current = newRequestKey();
    setSheet("call");
  };

  const openFollowUp = () => {
    setFollowDay(record.followUpDate ? startOfDay(new Date(record.followUpDate)) : null);
    setFollowTime(record.followUpDate ? timeKeyOf(record.followUpDate) : "10:00");
    setFollowNote(record.followUpNote || "");
    setSheet("followUp");
  };

  const openNotes = () => {
    setNotesText(record.notes || "");
    setSheet("notes");
  };

  const openOwner = () => {
    setOwnerId(record.ownerId ? String(record.ownerId) : null);
    setSheet("owner");
  };

  const problem = (error) => showProblem({ message: messageFromError(error) });

  // Won goes through Convert to customer, as on the web — when this person
  // may convert and the lead is not a customer yet.
  const wonConverts = nextStatus === "won" && record?.status !== "won" && mayConvert && !converted;

  const saveStatus = async () => {
    if (nextStatus === record.status && nextStatus !== "lost") {
      setSheet(null);
      return;
    }
    if (wonConverts) {
      setSheet(null);
      navigation.navigate(SCREENS.CONVERT_LEAD, { lead: record, markWon: true });
      return;
    }
    setBusy(true);
    try {
      await changeLeadStatus(leadId, nextStatus, lostReason.trim());
      setSheet(null);
      confirmDone(t("Moved to {status}", { status: leadStatusLabel(nextStatus) }));
      refresh();
    } catch (error) {
      problem(error);
    } finally {
      setBusy(false);
    }
  };

  const saveCall = async () => {
    setBusy(true);
    try {
      await logLeadCall(leadId, { outcome, notes: callNotes.trim() }, { requestKey: callKey.current });
      setSheet(null);
      confirmDone(t("Call saved"));
      calls.refetch();
    } catch (error) {
      problem(error);
    } finally {
      setBusy(false);
    }
  };

  const patch = async (payload, doneText) => {
    setBusy(true);
    try {
      await updateLead(leadId, payload);
      setSheet(null);
      confirmDone(doneText);
      lead.refetch();
    } catch (error) {
      problem(error);
    } finally {
      setBusy(false);
    }
  };

  const saveFollowUp = () => patch({ followUpDate: followUpIso(followDay, followTime), followUpNote: followNote.trim() }, t("Follow-up saved"));
  const clearFollowUp = () => patch({ followUpDate: null, followUpNote: "" }, t("Follow-up removed"));
  const saveNotes = () => patch({ notes: notesText.trim() }, t("Notes saved"));
  const saveOwner = () => patch({ ownerId }, t("Owner changed"));

  const flipHot = async () => {
    setBusy(true);
    try {
      await toggleLeadHot(leadId);
      confirmDone(record.isHot ? t("No longer hot") : t("Marked hot"));
      lead.refetch();
    } catch (error) {
      problem(error);
    } finally {
      setBusy(false);
    }
  };

  if (!record) {
    return (
      <Screen testID="lead-detail-screen">
        <ScreenHeader title={t("Lead")} onBack={() => navigation.goBack()} />
        <ListState isLoading={lead.isLoading} error={lead.error} onRetry={lead.refetch} isEmpty={false} testID="lead-detail" />
      </Screen>
    );
  }

  const followUp = followUpState(record);
  const ownerName = record.ownerId ? nameById.get(String(record.ownerId)) || null : null;
  const details = [
    [t("Company"), record.companyName && record.companyName !== record.name ? record.companyName : null],
    [t("Email"), record.email],
    [t("Source"), record.source],
    [t("Owner"), ownerName],
    [t("Budget"), record.budget ? formatAmount(record.budget) : null],
    [t("Follow-up"), record.followUpDate ? formatFollowUp(record.followUpDate) : null],
    [t("Client type"), record.clientType ? clientTypeLabel(record.clientType) : null],
    [t("Site address"), record.siteAddress],
    [t("Roof type"), record.roofType ? roofTypeLabel(record.roofType) : null],
    [t("Monthly bill"), record.monthlyElectricityBill ? formatAmount(record.monthlyElectricityBill) : null],
    [t("Units used (per month)"), record.estimatedUnitsConsumed ? String(record.estimatedUnitsConsumed) : null],
    [t("Capacity"), record.estimatedCapacityKw ? `${record.estimatedCapacityKw} kW` : null],
    [t("Connection type"), record.connectionType ? connectionTypeLabel(record.connectionType) : null],
    [t("Subsidy applicable"), record.clientType === "residential" ? (record.subsidyApplicable ? t("Yes") : t("No")) : null],
    [t("Site survey"), record.siteSurveyStatus ? siteSurveyStatusLabel(record.siteSurveyStatus) : null],
    [t("Site survey date"), record.siteSurveyStatus && record.siteSurveyStatus !== "not_scheduled" && record.siteSurveyDate ? formatDate(record.siteSurveyDate) : null],
    [t("Added"), formatDate(record.createdAt)],
  ].filter(([, value]) => value);

  const statusOptions = LEAD_STATUSES.map((value) => ({ value, label: leadStatusLabel(value) }));
  const outcomeOptions = CALL_OUTCOMES.map((value) => ({ value, label: callOutcomeLabel(value) }));
  const quickOptions = QUICK_DAYS.map((option) => ({ value: option.value, label: t(option.label) }));
  const quickValue = QUICK_DAYS.find((option) => followDay && dayFromNow(Number(option.value)).getTime() === followDay.getTime())?.value ?? null;
  const lostNeedsReason = nextStatus === "lost" && !lostReason.trim();
  const timeline = leadTimeline(record, calls.data || []);
  const webPage = crmUrl(`/leads/${leadId}`);

  const tiles = canEdit
    ? [
        { key: "change-status", icon: "swap-horizontal", label: t("Change stage"), onPress: openStatus },
        { key: "log-call", icon: "call-outline", label: t("Log a call"), onPress: openCallLog },
        { key: "follow-up", icon: "alarm-outline", label: t("Follow-up"), onPress: openFollowUp },
        {
          key: "toggle-hot",
          icon: record.isHot ? "flame" : "flame-outline",
          label: record.isHot ? t("Not hot") : t("Mark hot"),
          onPress: flipHot,
          tone: record.isHot ? "danger" : undefined,
        },
        { key: "edit", icon: "create-outline", label: t("Edit lead"), onPress: () => navigation.navigate(SCREENS.EDIT_LEAD, { lead: record }) },
        mayAssignOwner ? { key: "owner", icon: "person-add-outline", label: t("Assign owner"), onPress: openOwner } : null,
        mayConvert && !converted ? { key: "convert", icon: "business-outline", label: t("Make customer"), onPress: () => navigation.navigate(SCREENS.CONVERT_LEAD, { lead: record }) } : null,
        mayAssignVisit && !converted
          ? { key: "visit", icon: "navigate-outline", label: t("Site visit"), onPress: () => navigation.navigate(SCREENS.ASSIGN_VISIT, { leadId, name: leadTitle(record), siteAddress: record.siteAddress || "" }) }
          : null,
      ].filter(Boolean)
    : [];

  return (
    <Screen onRefresh={refresh} refreshing={lead.isRefreshing} testID="lead-detail-screen">
      <ScreenHeader title={leadTitle(record)} subtitle={record.phone || undefined} onBack={() => navigation.goBack()} />

      <Card>
        <View style={styles.pills}>
          <StatusPill label={leadStatusLabel(record.status)} tone={leadStatusTone(record.status)} testID="lead-status" />
          {record.isHot ? <StatusPill label={t("Hot")} tone="danger" icon="flame" testID="lead-hot" /> : null}
          {followUp ? <StatusPill label={followUp.label} tone={followUp.tone} testID="lead-followup" /> : null}
        </View>
        {record.followUpNote ? <Text style={[typography.body, styles.note]}>{record.followUpNote}</Text> : null}
        {record.status === "lost" && record.lostReason ? (
          <Text style={[typography.small, styles.lost]}>{t("Not eligible: {reason}", { reason: record.lostReason })}</Text>
        ) : null}
        <ContactButtons phone={record.phone} onCalled={canEdit ? openCallLog : undefined} testID="lead" />
      </Card>

      {converted ? (
        <Card testID="lead-converted">
          <View style={styles.convertedRow}>
            <Ionicons name="checkmark-circle" size={24} color={TONES.success.solid} />
            <Text style={[typography.body, styles.convertedText]}>{t("This lead is now a customer.")}</Text>
          </View>
          <Button
            title={t("Open customer")}
            icon="business-outline"
            variant="secondary"
            onPress={() => navigation.navigate(SCREENS.CUSTOMER_DETAIL, { customerId: String(record.convertedCustomerId) })}
            testID="lead-open-customer"
          />
        </Card>
      ) : null}

      {tiles.length ? (
        <View style={styles.actions}>
          {tiles.map((tile) => (
            <ActionTile key={tile.key} icon={tile.icon} label={tile.label} onPress={tile.onPress} disabled={busy} tone={tile.tone} testID={`lead-${tile.key}`} />
          ))}
        </View>
      ) : null}

      <Card>
        {details.map(([label, value]) => (
          <View key={label} style={styles.detail}>
            <Text style={[typography.small, styles.detailLabel]}>{label}</Text>
            <Text style={[typography.body, styles.detailValue]}>{value}</Text>
          </View>
        ))}
      </Card>

      <View style={styles.sectionRow}>
        <Text style={[typography.label, styles.sectionTitle]}>{t("Notes")}</Text>
        {canEdit ? <Button title={t("Edit notes")} icon="create-outline" variant="ghost" onPress={openNotes} testID="lead-edit-notes" /> : null}
      </View>
      <Card>
        <Text style={[typography.body, !record.notes && styles.muted]} testID="lead-notes">
          {record.notes || t("No notes yet.")}
        </Text>
      </Card>

      <SurveyList target={{ leadId, name: record.name, phone: record.phone, address: record.siteAddress }} navigation={navigation} testID="lead-surveys" />

      <Text style={[typography.label, styles.section]}>{t("Calls")}</Text>
      <ListState
        isLoading={calls.isLoading}
        error={calls.error}
        onRetry={calls.refetch}
        isEmpty={(calls.data || []).length === 0}
        emptyText={t("No calls logged yet.")}
        skeletonCount={1}
        testID="lead-calls"
      />
      {(calls.data || []).map((call) => (
        <Card key={call._id} testID={`lead-call-row-${call._id}`}>
          <View style={styles.callTop}>
            <StatusPill label={callOutcomeLabel(call.outcome)} tone={callOutcomeTone(call.outcome)} />
            <Text style={[typography.small, styles.callWhen]}>
              {formatDate(call.calledAt)} · {formatTime(call.calledAt)}
            </Text>
          </View>
          {call.notes ? <Text style={[typography.body, styles.note]}>{call.notes}</Text> : null}
        </Card>
      ))}

      <Text style={[typography.label, styles.section]}>{t("Activity")}</Text>
      <Card testID="lead-timeline">
        {timeline.map((entry) => (
          <View key={entry.key} style={styles.timelineRow} testID={`lead-timeline-${entry.key}`}>
            <View style={styles.dot} />
            <View style={styles.timelineText}>
              <Text style={typography.body}>{entry.text}</Text>
              <Text style={[typography.small, styles.callWhen]}>
                {formatDate(entry.date)} · {formatTime(entry.date)}
              </Text>
            </View>
          </View>
        ))}
      </Card>

      {webPage ? (
        <Button
          title={t("Open in CRM")}
          icon="open-outline"
          variant="secondary"
          onPress={() => Linking.openURL(webPage)}
          style={styles.crm}
          testID="lead-open-crm"
        />
      ) : null}
      {webPage ? <Text style={[typography.small, styles.crmHint]}>{t("Delete a lead in the CRM.")}</Text> : null}

      <BottomSheet
        visible={sheet === "status"}
        title={t("Move this lead to")}
        onClose={() => setSheet(null)}
        testID="lead-status-sheet"
        footer={
          <PrimaryButton
            title={wonConverts ? t("Next: make the customer") : t("Save stage")}
            icon={wonConverts ? "arrow-forward" : "checkmark"}
            onPress={saveStatus}
            loading={busy}
            disabled={!nextStatus || lostNeedsReason}
            testID="lead-status-save"
          />
        }
      >
        <ChoiceChips options={statusOptions} value={nextStatus} onChange={setNextStatus} testID="lead-status-choice" />
        {nextStatus === "lost" ? (
          <TextField
            label={t("Why is it not eligible? (required)")}
            value={lostReason}
            onChangeText={setLostReason}
            multiline
            containerStyle={styles.sheetField}
            testID="lead-lost-reason"
          />
        ) : null}
        {wonConverts ? <Text style={[typography.small, styles.sheetHint]}>{t("Won makes this lead a customer. Fill in the customer's details next.")}</Text> : null}
      </BottomSheet>

      <BottomSheet
        visible={sheet === "call"}
        title={t("How did the call go?")}
        onClose={() => setSheet(null)}
        testID="lead-call-sheet"
        footer={<PrimaryButton title={t("Save call")} icon="checkmark" onPress={saveCall} loading={busy} disabled={!outcome} testID="lead-call-save" />}
      >
        <ChoiceChips options={outcomeOptions} value={outcome} onChange={setOutcome} testID="lead-call-outcome" />
        <TextField label={t("Notes (optional)")} value={callNotes} onChangeText={setCallNotes} multiline containerStyle={styles.sheetField} testID="lead-call-notes" />
      </BottomSheet>

      <BottomSheet
        visible={sheet === "followUp"}
        title={t("Next follow-up")}
        onClose={() => setSheet(null)}
        testID="lead-followup-sheet"
        footer={
          <View style={styles.sheetFooter}>
            {record.followUpDate ? (
              <Button title={t("Remove")} variant="ghost" onPress={clearFollowUp} disabled={busy} testID="lead-followup-clear" />
            ) : null}
            <PrimaryButton title={t("Save follow-up")} icon="checkmark" onPress={saveFollowUp} loading={busy} disabled={!followDay} style={styles.grow} testID="lead-followup-save" />
          </View>
        }
      >
        <ChoiceChips options={quickOptions} value={quickValue} onChange={(value) => setFollowDay(dayFromNow(Number(value)))} testID="lead-followup-quick" />
        <View style={styles.sheetField}>
          <DateField label={t("Or pick a date")} value={followDay} onChange={setFollowDay} minimumDate={startOfDay(new Date())} testID="lead-followup-date" />
          <TimeField label={t("Time")} value={followTime} onChange={setFollowTime} testID="lead-followup-time" />
          <TextField label={t("Follow-up note")} value={followNote} onChangeText={setFollowNote} placeholder={t("For example: call about the quotation")} testID="lead-followup-note" />
        </View>
      </BottomSheet>

      <BottomSheet
        visible={sheet === "notes"}
        title={t("Notes")}
        onClose={() => setSheet(null)}
        testID="lead-notes-sheet"
        footer={<PrimaryButton title={t("Save notes")} icon="checkmark" onPress={saveNotes} loading={busy} testID="lead-notes-save" />}
      >
        <TextField value={notesText} onChangeText={setNotesText} multiline style={styles.notesBox} accessibilityLabel={t("Notes")} testID="lead-notes-input" />
      </BottomSheet>

      <BottomSheet
        visible={sheet === "owner"}
        title={t("Assign owner")}
        onClose={() => setSheet(null)}
        testID="lead-owner-sheet"
        footer={<PrimaryButton title={t("Save owner")} icon="checkmark" onPress={saveOwner} loading={busy} disabled={!ownerId || ownerId === String(record.ownerId)} testID="lead-owner-save" />}
      >
        <PersonPicker label={t("Owner")} people={users} value={ownerId} onChange={setOwnerId} showRole testID="lead-owner-picker" />
        <Text style={[typography.small, styles.sheetHint]}>{t("They get a notification. To give many leads at once, use the CRM.")}</Text>
      </BottomSheet>
    </Screen>
  );
}

function ActionTile({ icon, label, onPress, disabled, tone, testID }) {
  const palette = tone ? TONES[tone] : null;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.tile, palette && { backgroundColor: palette.bg, borderColor: palette.border }, pressed && styles.pressed]}
      testID={testID}
    >
      <Ionicons name={icon} size={26} color={palette ? palette.fg : colors.brandNavy} />
      <Text style={[typography.small, styles.tileText, palette && { color: palette.fg }]} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pills: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  note: { marginTop: spacing.sm },
  lost: { marginTop: spacing.sm, color: TONES.danger.fg },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginBottom: spacing.md },
  tile: {
    flexBasis: "31%",
    flexGrow: 1,
    minHeight: 80,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: INK[200],
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.sm,
    gap: spacing.xs,
  },
  tileText: { color: colors.brandNavy, fontWeight: "700", textAlign: "center" },
  pressed: { opacity: 0.8 },
  detail: { paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: INK[200] },
  detailLabel: { color: colors.textSecondary },
  detailValue: { marginTop: 2 },
  section: { marginTop: spacing.lg, marginBottom: spacing.sm },
  sectionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: spacing.md },
  sectionTitle: { flex: 1 },
  muted: { color: colors.textSecondary },
  callTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  callWhen: { color: colors.textSecondary },
  sheetField: { marginTop: spacing.lg },
  sheetHint: { marginTop: spacing.md, color: colors.textSecondary },
  sheetFooter: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  grow: { flex: 1 },
  notesBox: { minHeight: 140, textAlignVertical: "top" },
  convertedRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.md },
  convertedText: { flex: 1, fontWeight: "700" },
  timelineRow: { flexDirection: "row", gap: spacing.md, paddingVertical: spacing.sm },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.brandNavy, marginTop: 7 },
  timelineText: { flex: 1 },
  crm: { marginTop: spacing.lg },
  crmHint: { marginTop: spacing.xs, color: colors.textSecondary, textAlign: "center" },
});

export default LeadDetailScreen;
