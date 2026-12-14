import { useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import ListState from "../../../components/ListState";
import Card from "../../../components/Card";
import Tag from "../../../components/Tag";
import Button from "../../../components/Button";
import ConfirmSheet from "../../../components/ConfirmSheet";
import BottomSheet from "../../../components/BottomSheet";
import ChoiceChips from "../../../components/ChoiceChips";
import ErrorBanner from "../../../components/ErrorBanner";
import useServerData from "../../../hooks/useServerData";
import useDepartmentLabels from "../../../hooks/useDepartmentLabels";
import useSessionStore from "../../../store/sessionStore";
import useUserDirectory from "../../../hooks/useUserDirectory";
import useMyPermissions, { canAny } from "../../../hooks/useMyPermissions";
import { deactivateUser, getUser, reactivateUser, resendWelcomeEmail, resetDevice, updateUser } from "../api/hrApi";
import { DEPARTMENT_OPTIONS, WORK_TYPE_OPTIONS, addedDepartmentOptions, crmUrl, departmentLabel, workTypeLabel } from "../hr.utils";
import { roleTitle } from "../../../constants/roles.constants";
import { SCREENS } from "../../../constants/screens.constants";
import { messageFromError } from "../../../utils/apiError.utils";
import { formatDate } from "../../../utils/date.utils";
import { confirmDone } from "../../../feedback/feedback";
import { colors, spacing, typography } from "../../../theme";
import { markT, t } from "../../../i18n";

/** The admin's one-tap actions, each asked first. `run` answers the server's response. */
const ACTIONS = {
  welcome: {
    title: markT("Send the welcome email again?"),
    effect: markT("They get a new link to set their password (it works for 48 hours)."),
    confirm: markT("Yes, send"),
    run: (person) => resendWelcomeEmail(person._id),
  },
  device: {
    title: markT("Reset their phone?"),
    effect: markT("The next phone they check in from becomes their registered phone."),
    confirm: markT("Yes, reset phone"),
    done: markT("Phone reset"),
    run: (person) => resetDevice(person._id),
  },
  deactivate: {
    title: markT("Deactivate this person?"),
    effect: markT("They can no longer sign in. You can reactivate them later."),
    confirm: markT("Yes, deactivate"),
    tone: "danger",
    done: markT("Deactivated"),
    run: (person) => deactivateUser(person._id),
  },
  reactivate: {
    title: markT("Reactivate this person?"),
    effect: markT("They can sign in again."),
    confirm: markT("Yes, reactivate"),
    done: markT("Reactivated"),
    run: (person) => reactivateUser(person._id),
  },
};

function InfoRow({ label, value, testID }) {
  return (
    <View style={styles.info} testID={testID}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value || "—"}</Text>
    </View>
  );
}

/**
 * One person (2026-12-11, app parity B5) — the web's user page, the parts
 * that fit a phone. Everyone who may see the person reads their details and
 * opens their month. The admin also: changes department and work type,
 * sends the welcome email again, resets the registered phone, deactivates
 * or reactivates. Each asks first. Password, salary, permissions, team and
 * delete stay on the web ("Open in CRM").
 */
function UserDetailScreen({ navigation, route }) {
  useDepartmentLabels();
  const { userId, name } = route.params;
  const me = useSessionStore((state) => state.user);
  const isAdmin = me?.role === "admin";
  const { permissions } = useMyPermissions();
  const { nameById } = useUserDirectory();
  const detail = useServerData(async () => (await getUser(userId)).data.data, { deps: [userId] });
  const person = detail.data;
  const [asking, setAsking] = useState(null); // ACTIONS key
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);
  const [editing, setEditing] = useState(null); // { department, workType }
  const isSelf = String(userId) === String(me?._id);
  const seesAttendance = canAny(permissions, "attendance", ["view_team", "view_all"]) && person && !["admin", "customer"].includes(person.role);
  const webUrl = isAdmin ? crmUrl(`/settings/users/${userId}`) : null;

  async function run() {
    const action = ACTIONS[asking];
    setBusy(true);
    setProblem(null);
    try {
      const response = await action.run(person);
      if (asking === "welcome" && response?.data?.data?.sent === false) {
        setProblem(t("The email could not be sent. Please try again later."));
        return;
      }
      setAsking(null);
      confirmDone(asking === "welcome" ? t("Welcome email sent") : t(action.done));
      await detail.refetch();
    } catch (error) {
      setProblem(messageFromError(error));
    } finally {
      setBusy(false);
    }
  }

  async function saveWork() {
    setBusy(true);
    setProblem(null);
    try {
      await updateUser(userId, { department: editing.department, workType: editing.workType });
      setEditing(null);
      confirmDone(t("Saved"));
      await detail.refetch();
    } catch (error) {
      setProblem(messageFromError(error));
    } finally {
      setBusy(false);
    }
  }

  const action = asking ? ACTIONS[asking] : null;
  const active = person?.isActive !== false;

  return (
    <Screen onRefresh={detail.refetch} refreshing={detail.isRefreshing} testID="user-detail-screen">
      <ScreenHeader title={person?.name || name || t("Person")} subtitle={person ? roleTitle(person.role) : null} onBack={() => navigation.goBack()} />
      <ListState isLoading={detail.isLoading} error={detail.error} onRetry={detail.refetch} testID="user-detail" />

      {person && !detail.error ? (
        <>
          <Card>
            <View style={styles.tags}>
              <Tag label={active ? t("Active") : t("Inactive")} tone={active ? "success" : "neutral"} />
            </View>
            <InfoRow label={t("Email")} value={person.email} />
            <InfoRow label={t("Phone")} value={person.phone} />
            <InfoRow label={t("Department")} value={departmentLabel(person.department)} testID="user-detail-department" />
            <InfoRow label={t("Work type")} value={workTypeLabel(person.workType || "field")} testID="user-detail-work-type" />
            {person.designation ? <InfoRow label={t("Designation")} value={person.designation} testID="user-detail-designation" /> : null}
            {person.managerId ? <InfoRow label={t("Manager")} value={nameById.get(String(person.managerId?._id || person.managerId))} /> : null}
            <InfoRow
              label={t("Registered phone")}
              value={person.boundDeviceId ? t("Registered since {date}", { date: formatDate(person.boundDeviceAt) }) : t("Not registered yet")}
              testID="user-detail-device"
            />
          </Card>

          {seesAttendance ? (
            <Button
              title={t("Attendance this month")}
              icon="calendar-outline"
              variant="secondary"
              onPress={() => navigation.navigate(SCREENS.MONTH_SHEET, { employeeId: person._id, name: person.name })}
              style={styles.button}
              testID="user-detail-month"
            />
          ) : null}

          {isAdmin ? (
            <>
              <Text style={styles.heading} accessibilityRole="header">
                {t("Admin")}
              </Text>
              <Button
                title={t("Change department / work type")}
                icon="briefcase-outline"
                variant="secondary"
                onPress={() => {
                  setProblem(null);
                  setEditing({ department: person.department || null, workType: person.workType || "field" });
                }}
                style={styles.button}
                testID="user-detail-edit-work"
              />
              {active ? (
                <Button
                  title={t("Resend welcome email")}
                  icon="mail-outline"
                  variant="secondary"
                  onPress={() => {
                    setProblem(null);
                    setAsking("welcome");
                  }}
                  style={styles.button}
                  testID="user-detail-welcome"
                />
              ) : null}
              {active ? (
                <Button
                  title={t("Reset phone")}
                  icon="phone-portrait-outline"
                  variant="secondary"
                  onPress={() => {
                    setProblem(null);
                    setAsking("device");
                  }}
                  style={styles.button}
                  testID="user-detail-reset-device"
                />
              ) : null}
              {!isSelf ? (
                <Button
                  title={active ? t("Deactivate") : t("Reactivate")}
                  icon={active ? "person-remove-outline" : "person-add-outline"}
                  variant={active ? "danger" : "primary"}
                  onPress={() => {
                    setProblem(null);
                    setAsking(active ? "deactivate" : "reactivate");
                  }}
                  style={styles.button}
                  testID={active ? "user-detail-deactivate" : "user-detail-reactivate"}
                />
              ) : null}
              {webUrl ? (
                <>
                  <Button title={t("Open in CRM")} icon="open-outline" variant="ghost" onPress={() => Linking.openURL(webUrl)} style={styles.button} testID="user-detail-open-crm" />
                  <Text style={styles.note}>{t("Password, salary, permissions, team and delete are on the CRM website.")}</Text>
                </>
              ) : null}
            </>
          ) : null}
        </>
      ) : null}

      <ConfirmSheet
        visible={Boolean(asking)}
        title={action ? t(action.title) : ""}
        lines={action && person ? [person.name, t(action.effect)] : []}
        confirmTitle={action ? t(action.confirm) : ""}
        tone={action?.tone}
        busy={busy}
        onCancel={() => setAsking(null)}
        onConfirm={run}
        testID="user-action-confirm"
      >
        <ErrorBanner message={problem} testID="user-action-error" />
        {problem && asking === "deactivate" ? <Text style={styles.note}>{t("To hand over their team or leads first, use Open in CRM.")}</Text> : null}
      </ConfirmSheet>

      <BottomSheet
        visible={Boolean(editing)}
        title={t("Department and work type")}
        onClose={() => setEditing(null)}
        testID="user-work-sheet"
        footer={<Button title={t("Save")} onPress={saveWork} loading={busy} testID="user-work-save" />}
      >
        {editing ? (
          <>
            <Text style={styles.sheetLabel}>{t("Department")}</Text>
            <ChoiceChips
              options={[
                ...DEPARTMENT_OPTIONS.map((option) => ({ value: option.value, label: t(option.label) })),
                ...addedDepartmentOptions(),
              ]}
              value={editing.department}
              onChange={(department) => setEditing({ ...editing, department })}
              testID="user-work-department"
            />
            <Text style={styles.sheetLabel}>{t("Work type")}</Text>
            <ChoiceChips
              options={WORK_TYPE_OPTIONS.map((option) => ({ value: option.value, label: t(option.label) }))}
              value={editing.workType}
              onChange={(workType) => setEditing({ ...editing, workType })}
              testID="user-work-type"
            />
            <Text style={styles.note}>{t("Office staff are expected at the office; field staff check in anywhere with a photo.")}</Text>
            <ErrorBanner message={problem} testID="user-work-error" />
          </>
        ) : null}
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tags: { flexDirection: "row", marginBottom: spacing.sm },
  info: { paddingVertical: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.cardBorder },
  infoLabel: { ...typography.caption },
  infoValue: { ...typography.body, marginTop: 2 },
  heading: { ...typography.heading, marginTop: spacing.xl, marginBottom: spacing.xs },
  button: { marginTop: spacing.sm },
  note: { ...typography.small, textAlign: "center", marginTop: spacing.sm },
  sheetLabel: { ...typography.label, marginTop: spacing.md, marginBottom: spacing.sm },
});

export default UserDetailScreen;
