import { useState } from "react";
import { Image, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import Button from "../../../components/Button";
import SectionTitle from "../../../components/SectionTitle";
import StatusPill from "../../../components/StatusPill";
import ListState from "../../../components/ListState";
import PrimaryButton from "../../../components/PrimaryButton";
import TextField from "../../../components/TextField";
import LinkText from "../../../components/LinkText";
import ErrorBanner from "../../../components/ErrorBanner";
import OfflineNote from "../../../components/OfflineNote";
import useServerData from "../../../hooks/useServerData";
import useIsOnline from "../../../hooks/useIsOnline";
import useSessionStore from "../../../store/sessionStore";
import { changeComplaintStatus, getComplaint, linkComplaintCustomer, saveComplaintContact, sendComplaintBack } from "../api/complaintApi";
import { CALLBACK_LABEL, PRIORITY, STATUS_TONE, complaintSourceLabel, isResolved, mapsUrl, nextSteps, statusLabel, timeAgo } from "../complaints.utils";
import { SCREENS } from "../../../constants/screens.constants";
import { messageFromError } from "../../../utils/apiError.utils";
import { formatDate } from "../../../utils/date.utils";
import { colors, layout, radius, spacing, typography } from "../../../theme";
import { TONES } from "../../../theme/tones";
import { t } from "../../../i18n";
import { confirmDone } from "../../../feedback/feedback";

const STEP_ICON = { on_the_way: "car", working: "construct", resolved: "checkmark-circle" };

/**
 * One customer complaint (2026-10-23), for the person handling it in the
 * field: one big Call button, Google Maps, what the customer said, the
 * matched customer, who assigned it. Assigners get Assign / Reassign; the
 * technician the next steps (On the way → Working → Resolved, with an
 * optional note), a live photo, and Send back with a reason. The server
 * decides who may do what (`canAssign`, `canWork`); a refusal is shown in its
 * words. Offline, the buttons stay, disabled (§3.3).
 */
const HISTORY_TEXT = {
  sent_back: (entry) => t("Sent back — {reason}", { reason: entry.comment }),
  status_change: (entry) => `${statusLabel(entry.toStatus)}${entry.comment ? ` — ${entry.comment}` : ""}`,
};

function historyText(entry) {
  if (entry.type === "comment" && entry.by === "Customer") return t("Complaint received");
  return HISTORY_TEXT[entry.type]?.(entry) ?? entry.comment ?? entry.type;
}

function ComplaintDetailScreen({ navigation, route }) {
  const { ticketId } = route.params;
  const isOnline = useIsOnline();
  const me = useSessionStore((state) => state.user);
  const complaint = useServerData(async () => (await getComplaint(ticketId)).data.data, { deps: [ticketId] });
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [sendingBack, setSendingBack] = useState(false);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState(null);

  const record = complaint.data;
  const isMine = Boolean(record?.assignedTo) && String(record.assignedTo._id) === String(me?._id);
  const canWork = Boolean(record?.canWork && record.assignedTo) && !isResolved(record);
  const priority = record ? PRIORITY[record.priority] : null;

  async function move(status) {
    setBusy(status);
    setActionError(null);
    try {
      await changeComplaintStatus(ticketId, status, note.trim() || undefined);
      confirmDone(statusLabel(status));
      setNote("");
      await complaint.refetch();
    } catch (error) {
      setActionError(messageFromError(error));
    } finally {
      setBusy(null);
    }
  }

  // Unknown caller (2026-10-23): an assigner links the complaint to a customer, then saves the number.
  async function act(key, action) {
    setBusy(key);
    setActionError(null);
    try {
      await action();
      confirmDone(t("Saved"));
      await complaint.refetch();
    } catch (error) {
      setActionError(messageFromError(error));
    } finally {
      setBusy(null);
    }
  }

  async function sendBack() {
    if (reason.trim().length < 5) {
      setReasonError(t("Please say why you are sending it back."));
      return;
    }
    setBusy("send-back");
    setActionError(null);
    try {
      await sendComplaintBack(ticketId, reason.trim());
      navigation.goBack();
      confirmDone(t("Sent back"), { afterLeaving: true });
    } catch (error) {
      setActionError(messageFromError(error));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen onRefresh={complaint.refetch} refreshing={complaint.isRefreshing} testID="complaint-detail-screen">
      <ScreenHeader title={record?.number ? t("Complaint {number}", { number: record.number }) : t("Complaint")} onBack={() => navigation.goBack()} />

      <ListState isLoading={complaint.isLoading} error={complaint.error} onRetry={complaint.refetch} skeleton="service" skeletonCount={2} testID="complaint-detail" />

      {record ? (
        <>
          <Card>
            <View style={styles.header}>
              <Text style={[typography.heading, styles.customer]}>{record.contactName || record.customer?.companyName || t("Customer")}</Text>
              <StatusPill label={statusLabel(record.status)} tone={STATUS_TONE[record.status]} testID="complaint-status" />
            </View>
            <Text style={[typography.small, styles.line, record.matchedCustomer ? styles.matched : null]} testID="complaint-match">
              {record.matchedCustomer
                ? record.matchedCustomer.commissioningDate
                  ? t("Existing customer: {name}, installed {date}", {
                      name: record.matchedCustomer.companyName,
                      date: formatDate(record.matchedCustomer.commissioningDate),
                    })
                  : t("Existing customer: {name}", { name: record.matchedCustomer.companyName })
                : t("Not matched to an existing customer")}
            </Text>
            {!record.matchedCustomer && record.companyName ? (
              <Text style={[typography.body, styles.line, styles.bold]}>{t("They typed: {name}", { name: record.companyName })}</Text>
            ) : null}
            {record.canAssign && !record.matchedCustomer
              ? (record.suggestedCustomers || []).map((suggestion) => (
                  <Button
                    key={suggestion._id}
                    title={t("Did you mean {name}? Link", { name: suggestion.companyName })}
                    icon="link-outline"
                    variant="secondary"
                    onPress={() => act(`link-${suggestion._id}`, () => linkComplaintCustomer(ticketId, suggestion._id))}
                    loading={busy === `link-${suggestion._id}`}
                    disabled={!isOnline || busy !== null}
                    style={styles.button}
                    testID={`complaint-link-${suggestion._id}`}
                  />
                ))
              : null}
            {record.canSaveContact && record.matchedCustomer ? (
              <Button
                title={t("Save {phone} as a contact for {name}", { phone: record.contactPhone, name: record.matchedCustomer.companyName })}
                icon="person-add-outline"
                variant="secondary"
                onPress={() => act("save-contact", () => saveComplaintContact(ticketId))}
                loading={busy === "save-contact"}
                disabled={!isOnline || busy !== null}
                style={styles.button}
                testID="complaint-save-contact"
              />
            ) : null}
            {record.address ? <Text style={[typography.body, styles.line]}>{record.address}</Text> : null}
            {record.callbackTime ? (
              <Text style={[typography.small, styles.line]} testID="complaint-callback">
                {t("Wants a call: {when}", { when: CALLBACK_LABEL[record.callbackTime] ? t(CALLBACK_LABEL[record.callbackTime]) : record.callbackTime })}
              </Text>
            ) : null}

            {record.contactPhone ? (
              <Pressable
                onPress={() => Linking.openURL(`tel:${record.contactPhone.replace(/[^\d+]/g, "")}`)}
                accessibilityRole="button"
                accessibilityLabel={t("Call {name}", { name: record.contactName || t("customer") })}
                style={styles.call}
                testID="complaint-call"
              >
                <Ionicons name="call-outline" size={20} color={colors.textOnBrand} />
                <Text style={styles.callText} numberOfLines={1}>
                  {t("Call {phone}", { phone: record.contactPhone })}
                </Text>
              </Pressable>
            ) : null}
            <Pressable onPress={() => Linking.openURL(mapsUrl(record))} accessibilityRole="button" style={styles.maps} testID="complaint-maps">
              <Ionicons name="navigate-outline" size={20} color={colors.brandNavy} />
              <Text style={styles.mapsText}>{t("Open in Google Maps")}</Text>
            </Pressable>
          </Card>

          <Card>
            <Text style={typography.small}>{t("Sent {when}", { when: timeAgo(record.createdAt) })}</Text>
            {complaintSourceLabel(record.complaintSource) ? (
              <Text style={[typography.small, styles.line]} testID="complaint-source">
                {t("Source: {source}", { source: complaintSourceLabel(record.complaintSource) })}
              </Text>
            ) : null}
            <Text style={[typography.body, styles.line]} testID="complaint-description">
              {record.description}
            </Text>
            {record.customerPhotos.length > 0 ? (
              <View style={styles.photos}>
                {record.customerPhotos.map((photo, index) => (
                  <Pressable key={photo.url} onPress={() => Linking.openURL(photo.url)} accessibilityLabel={t("Open customer photo {number}", { number: index + 1 })} testID={`complaint-photo-${index}`}>
                    <Image source={{ uri: photo.url }} style={styles.photo} />
                  </Pressable>
                ))}
              </View>
            ) : null}
          </Card>

          <Card>
            <View style={styles.header}>
              <Text style={typography.heading}>{t("Assignment")}</Text>
              {priority ? <StatusPill label={t(priority.label)} tone={priority.tone} /> : null}
            </View>
            {record.assignedTo ? (
              <>
                <Text style={[typography.bodyStrong, styles.line]}>
                  {record.assignedTo.name}
                  {record.visitDate ? ` · ${t("visit {date}", { date: formatDate(record.visitDate) })}` : ""}
                </Text>
                {record.assignedBy ? <Text style={[typography.small, styles.line]}>{t("Assigned by {name}", { name: record.assignedBy.name })}</Text> : null}
              </>
            ) : (
              <Text style={[typography.body, styles.line, styles.danger]}>{t("Not assigned yet")}</Text>
            )}
            {record.canAssign ? (
              <Button
                title={record.assignedTo ? t("Reassign") : t("Assign")}
                icon="person-add-outline"
                variant={record.assignedTo ? "secondary" : "primary"}
                onPress={() => navigation.navigate(SCREENS.ASSIGN_COMPLAINT, { ticketId })}
                disabled={!isOnline}
                style={styles.button}
                testID="complaint-assign"
              />
            ) : null}
          </Card>

          <ErrorBanner message={actionError} testID="complaint-action-error" />

          {canWork ? (
            <Card>
              <Text style={typography.heading}>{t("Update")}</Text>
              <TextField label={t("Note (optional)")} value={note} onChangeText={setNote} maxLength={1000} containerStyle={styles.button} testID="complaint-note" />
              {nextSteps(record).map((step) => (
                <PrimaryButton
                  key={step.value}
                  title={t(step.label)}
                  icon={STEP_ICON[step.value]}
                  onPress={() => move(step.value)}
                  loading={busy === step.value}
                  disabled={!isOnline || busy !== null}
                  style={styles.button}
                  testID={`complaint-step-${step.value}`}
                />
              ))}
              <Pressable
                onPress={() => navigation.navigate(SCREENS.COMPLAINT_PHOTO, { ticketId })}
                disabled={!isOnline}
                accessibilityRole="button"
                style={({ pressed }) => [styles.secondary, pressed && styles.pressed, !isOnline && styles.disabled]}
                testID="complaint-photo"
              >
                <Ionicons name="camera-outline" size={20} color={colors.brandNavy} />
                <Text style={styles.mapsText}>{t("Add photo")}</Text>
              </Pressable>

              {isMine && !sendingBack ? (
                <View style={styles.sendBackLink}>
                  <LinkText
                    title={record.assignedBy ? t("Send back to {name}", { name: record.assignedBy.name.split(" ")[0] }) : t("Send back")}
                    onPress={() => setSendingBack(true)}
                    testID="complaint-send-back"
                  />
                </View>
              ) : null}
              {isMine && sendingBack ? (
                <>
                  <TextField
                    label={t("Why are you sending it back?")}
                    value={reason}
                    onChangeText={(value) => {
                      setReason(value);
                      setReasonError(null);
                    }}
                    maxLength={500}
                    error={reasonError}
                    containerStyle={styles.button}
                    testID="complaint-send-back-reason"
                  />
                  <PrimaryButton
                    title={t("Send back")}
                    icon="arrow-undo"
                    onPress={sendBack}
                    loading={busy === "send-back"}
                    disabled={!isOnline || busy !== null}
                    style={styles.button}
                    testID="complaint-send-back-confirm"
                  />
                </>
              ) : null}
              {!isOnline ? <OfflineNote what={t("updating a complaint")} /> : null}
            </Card>
          ) : null}

          {record.staffPhotos.length > 0 ? (
            <Card>
              <Text style={typography.heading}>{t("Photos from the site")}</Text>
              <View style={styles.photos}>
                {record.staffPhotos.map((photo, index) => (
                  <Pressable key={photo.url} onPress={() => Linking.openURL(photo.url)} accessibilityLabel={t("Open site photo {number}", { number: index + 1 })}>
                    <Image source={{ uri: photo.url }} style={styles.photo} />
                  </Pressable>
                ))}
              </View>
            </Card>
          ) : null}

          <SectionTitle title={t("History")} style={styles.section} />
          {record.history.length ? (
            <Card>
              {/* A key per entry, not the index: with index keys, a refetch that
                  added entries drew one row's text over another on Android. */}
              {record.history.map((entry, index) => (
                <View key={`${entry.createdAt}-${entry.type}-${index}`} style={[styles.history, index > 0 && styles.historyDivider]}>
                  <Text style={typography.body}>{historyText(entry)}</Text>
                  <Text style={typography.small}>
                    {entry.by} · {timeAgo(entry.createdAt)}
                  </Text>
                </View>
              ))}
            </Card>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.sm },
  customer: { flex: 1 },
  line: { marginTop: spacing.sm },
  bold: { fontWeight: "600" },
  matched: { color: TONES.success.fg, fontWeight: "600" },
  danger: { color: colors.danger, fontWeight: "600" },
  call: {
    marginTop: spacing.md,
    minHeight: layout.button,
    borderRadius: radius.md,
    backgroundColor: colors.action,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  callText: { ...typography.button, color: colors.textOnBrand, flexShrink: 1 },
  maps: { marginTop: spacing.sm, minHeight: layout.minTap, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm },
  mapsText: { ...typography.button, color: colors.brandNavy },
  secondary: {
    marginTop: spacing.md,
    minHeight: layout.button,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    backgroundColor: colors.card,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
  sendBackLink: { marginTop: spacing.lg, alignSelf: "center" },
  photos: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginTop: spacing.md },
  photo: { width: 96, height: 96, borderRadius: radius.md, backgroundColor: colors.pressed },
  button: { marginTop: spacing.md },
  section: { marginTop: spacing.md },
  history: { paddingVertical: spacing.sm },
  historyDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.cardBorder },
});

export default ComplaintDetailScreen;
