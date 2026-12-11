import { useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import StatusPill from "../../../components/StatusPill";
import ListState from "../../../components/ListState";
import TextField from "../../../components/TextField";
import BottomSheet from "../../../components/BottomSheet";
import PrimaryButton from "../../../components/PrimaryButton";
import ChoiceChips from "../../../components/ChoiceChips";
import ContactButtons from "../components/ContactButtons";
import SurveyList from "../../survey/components/SurveyList";
import useServerData from "../../../hooks/useServerData";
import useMyPermissions, { can } from "../../../hooks/useMyPermissions";
import { changeLeadStatus, getLead, listLeadCalls, logLeadCall, toggleLeadHot } from "../api/salesApi";
import { newRequestKey } from "../../../api/sendOnce";
import {
  CALL_OUTCOMES,
  LEAD_STATUSES,
  callOutcomeLabel,
  callOutcomeTone,
  clientTypeLabel,
  followUpState,
  leadStatusLabel,
  leadStatusTone,
  leadTitle,
} from "../sales.utils";
import { formatAmount } from "../../expenses/expenses.utils";
import { confirmDone, showProblem } from "../../../feedback/feedback";
import { messageFromError } from "../../../utils/apiError.utils";
import { formatDate, formatTime } from "../../../utils/date.utils";
import { colors, radius, spacing, typography } from "../../../theme";
import { INK, TONES } from "../../../theme/tones";
import { t } from "../../../i18n";

/**
 * One lead (2026-12-10, app redesign phase B): who, how to reach them, the
 * follow-up, and the calls so far. With leads.edit: change the stage (Lost
 * asks why, as the server requires), mark it hot, and log a call — after
 * tapping Call, the app asks how the call went.
 */
function LeadDetailScreen({ route, navigation }) {
  const { leadId } = route.params;
  const { permissions } = useMyPermissions();
  const canEdit = can(permissions, "leads", "edit");

  const lead = useServerData(async () => (await getLead(leadId)).data.data);
  const calls = useServerData(async () => (await listLeadCalls(leadId)).data.data, { initialData: [] });

  const [sheet, setSheet] = useState(null); // "status" | "call" | null
  const [nextStatus, setNextStatus] = useState(null);
  const [lostReason, setLostReason] = useState("");
  const [outcome, setOutcome] = useState(null);
  const [callNotes, setCallNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const callKey = useRef(null);

  const record = lead.data;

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

  const problem = (error) => showProblem({ message: messageFromError(error) });

  const saveStatus = async () => {
    if (nextStatus === record.status && nextStatus !== "lost") {
      setSheet(null);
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
  const details = [
    [t("Company"), record.companyName && record.companyName !== record.name ? record.companyName : null],
    [t("Email"), record.email],
    [t("Client type"), record.clientType ? clientTypeLabel(record.clientType) : null],
    [t("Site address"), record.siteAddress],
    [t("Monthly bill"), record.monthlyElectricityBill ? formatAmount(record.monthlyElectricityBill) : null],
    [t("Capacity"), record.estimatedCapacityKw ? `${record.estimatedCapacityKw} kW` : null],
    [t("Added"), formatDate(record.createdAt)],
  ].filter(([, value]) => value);

  const statusOptions = LEAD_STATUSES.map((value) => ({ value, label: leadStatusLabel(value) }));
  const outcomeOptions = CALL_OUTCOMES.map((value) => ({ value, label: callOutcomeLabel(value) }));
  const lostNeedsReason = nextStatus === "lost" && !lostReason.trim();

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
          <Text style={[typography.small, styles.lost]}>{t("Lost because: {reason}", { reason: record.lostReason })}</Text>
        ) : null}
        <ContactButtons phone={record.phone} onCalled={canEdit ? openCallLog : undefined} testID="lead" />
      </Card>

      {canEdit ? (
        <View style={styles.actions}>
          <ActionTile icon="swap-horizontal" label={t("Change stage")} onPress={openStatus} disabled={busy} testID="lead-change-status" />
          <ActionTile icon="call-outline" label={t("Log a call")} onPress={openCallLog} disabled={busy} testID="lead-log-call" />
          <ActionTile
            icon={record.isHot ? "flame" : "flame-outline"}
            label={record.isHot ? t("Not hot") : t("Mark hot")}
            onPress={flipHot}
            disabled={busy}
            tone={record.isHot ? "danger" : undefined}
            testID="lead-toggle-hot"
          />
        </View>
      ) : null}

      <Card>
        {details.map(([label, value]) => (
          <View key={label} style={styles.detail}>
            <Text style={[typography.small, styles.detailLabel]}>{label}</Text>
            <Text style={[typography.body, styles.detailValue]}>{value}</Text>
          </View>
        ))}
        {record.notes ? (
          <View style={styles.detail}>
            <Text style={[typography.small, styles.detailLabel]}>{t("Notes")}</Text>
            <Text style={[typography.body, styles.detailValue]}>{record.notes}</Text>
          </View>
        ) : null}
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

      <BottomSheet
        visible={sheet === "status"}
        title={t("Move this lead to")}
        onClose={() => setSheet(null)}
        testID="lead-status-sheet"
        footer={
          <PrimaryButton
            title={t("Save stage")}
            icon="checkmark"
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
            label={t("Why was it lost? (required)")}
            value={lostReason}
            onChangeText={setLostReason}
            multiline
            containerStyle={styles.sheetField}
            testID="lead-lost-reason"
          />
        ) : null}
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
  actions: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.md },
  tile: {
    flex: 1,
    minHeight: 76,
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
  callTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  callWhen: { color: colors.textSecondary },
  sheetField: { marginTop: spacing.lg },
});

export default LeadDetailScreen;
