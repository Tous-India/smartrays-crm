import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import StatusPill from "../../../components/StatusPill";
import ListState from "../../../components/ListState";
import PrimaryButton from "../../../components/PrimaryButton";
import ErrorBanner from "../../../components/ErrorBanner";
import OfflineNote from "../../../components/OfflineNote";
import useServerData from "../../../hooks/useServerData";
import useUserDirectory from "../../../hooks/useUserDirectory";
import useIsOnline from "../../../hooks/useIsOnline";
import useMyPermissions, { can } from "../../../hooks/useMyPermissions";
import { getService, setServiceStatus, setSubtaskDone } from "../api/serviceApi";
import { findVisitForService } from "../../visits/api/visitApi";
import VisitPanel from "../../visits/components/VisitPanel";
import { surveyTargetOfVisit } from "../../survey/survey.utils";
import useSessionStore from "../../../store/sessionStore";
import { SERVICE_STATUS, isOverdue } from "../services.utils";
import { formatDate } from "../../../utils/date.utils";
import { messageFromError } from "../../../utils/apiError.utils";
import { SCREENS } from "../../../constants/screens.constants";
import { colors, layout, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";
import { confirmDone } from "../../../feedback/feedback";

/**
 * One service (app-plan.md §1.6): what it is, when it is due, who assigned
 * it, and its subtasks — each tickable through the subtask endpoint — and
 * "Mark complete" through the status endpoint. Both already let the
 * assignee act without an edit grant; the app sends the request and shows
 * the server's answer, including its refusal, verbatim. Every change
 * re-reads the record, so what is shown is what the server holds.
 *
 * Offline, ticking and completing are server changes with no queue (§3.3):
 * the controls stay, disabled, with the reason.
 *
 * "Edit" appears only when the server's permissions carry services.edit (a
 * manager, from the Team tab, where the form is registered); an employee
 * never sees it, and the server would refuse the PATCH regardless.
 */
function ServiceDetailScreen({ navigation, route }) {
  const { serviceId } = route.params;
  const isOnline = useIsOnline();
  const service = useServerData(async () => (await getService(serviceId)).data.data, { deps: [serviceId] });
  // A site visit behind this service, if any (2026-10-22): then the visit's
  // own steps replace "Mark complete" — Done at the site completes it.
  const visit = useServerData(() => findVisitForService(serviceId), { deps: [serviceId] });
  const me = useSessionStore((state) => state.user);
  const { nameById } = useUserDirectory();
  const { permissions } = useMyPermissions();
  // `hideEdit` (2026-12-11, app B3): opened from an AMC, where no edit form is registered.
  const canEdit = can(permissions, "services", "edit") && !route.params?.hideEdit;
  const [busyKey, setBusyKey] = useState(null);
  const [actionError, setActionError] = useState(null);

  async function runAction(key, action, doneMessage) {
    setBusyKey(key);
    setActionError(null);

    try {
      await action();
      confirmDone(doneMessage);
      await service.refetch();
    } catch (error) {
      setActionError(messageFromError(error));
    } finally {
      setBusyKey(null);
    }
  }

  const record = service.data;
  const isCompleted = record?.status === SERVICE_STATUS.COMPLETED;
  const siteVisit = visit.data;

  async function refreshAll() {
    await Promise.all([service.refetch(), visit.refetch()]);
  }

  return (
    <Screen onRefresh={refreshAll} refreshing={service.isRefreshing} testID="service-detail-screen">
      <ScreenHeader
        title={record?.title || t("Service")}
        onBack={() => navigation.goBack()}
        right={
          record && canEdit ? (
            <Pressable
              onPress={() => navigation.navigate(SCREENS.SERVICE_FORM, { service: record })}
              disabled={!isOnline}
              accessibilityRole="button"
              accessibilityLabel={t("Edit service")}
              style={styles.edit}
              testID="service-edit"
            >
              <Ionicons name="create-outline" size={24} color={isOnline ? colors.brandNavy : colors.disabled} />
            </Pressable>
          ) : null
        }
      />

      <ListState isLoading={service.isLoading} error={service.error} onRetry={service.refetch} skeleton="service" skeletonCount={2} testID="service-detail" />

      {record ? (
        <>
          <Card>
            <View style={styles.pills}>
              {isCompleted ? <StatusPill label={t("Completed")} tone="success" /> : <StatusPill label={t("To Do")} />}
              {isOverdue(record) ? <StatusPill label={t("Overdue")} tone="danger" testID="service-detail-overdue" /> : null}
            </View>
            <Row label={t("Due date")} value={record.dueDate ? formatDate(record.dueDate) : t("No due date")} />
            <Row label={t("Assigned by")} value={nameById.get(record.createdById) || "—"} />
            {isCompleted ? (
              <Row
                label={t("Completed")}
                value={t("{date} by {name}", { date: formatDate(record.completedAt), name: nameById.get(record.completedById) || "—" })}
              />
            ) : null}
            {record.description ? (
              <>
                <Text style={[typography.label, styles.rowLabel]}>{t("Description")}</Text>
                <Text style={typography.body} testID="service-detail-description">
                  {record.description}
                </Text>
              </>
            ) : null}
          </Card>

          <Card>
            <Text style={typography.heading}>{t("Subtasks")}</Text>
            {record.subtasks.length === 0 ? (
              <Text style={[typography.subtitle, styles.rowValue]}>{t("No subtasks.")}</Text>
            ) : (
              record.subtasks.map((subtask) => (
                <Pressable
                  key={subtask._id}
                  onPress={() => runAction(subtask._id, () => setSubtaskDone(serviceId, subtask._id, !subtask.isDone), t("Saved"))}
                  disabled={!isOnline || busyKey !== null}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: subtask.isDone, disabled: !isOnline || busyKey !== null }}
                  style={styles.subtask}
                  testID={`subtask-${subtask._id}`}
                >
                  <Ionicons
                    name={subtask.isDone ? "checkbox" : "square-outline"}
                    size={24}
                    color={subtask.isDone ? colors.brandNavy : colors.textSecondary}
                  />
                  <Text style={[typography.body, styles.subtaskTitle, subtask.isDone && styles.subtaskDone]}>{subtask.title}</Text>
                </Pressable>
              ))
            )}
          </Card>

          {siteVisit ? (
            <VisitPanel
              visit={siteVisit}
              canAct={String(record.assignedToId) === String(me?._id)}
              isOnline={isOnline}
              onChanged={refreshAll}
              onTakePhoto={() => navigation.navigate(SCREENS.VISIT_PHOTO, { visitId: siteVisit._id })}
              onFillSurvey={surveyTargetOfVisit(siteVisit) ? () => navigation.navigate(SCREENS.SITE_SURVEY, { visitId: siteVisit._id, ...surveyTargetOfVisit(siteVisit) }) : undefined}
            />
          ) : null}

          <ErrorBanner message={actionError} testID="service-action-error" />

          {isCompleted || siteVisit ? null : (
            <PrimaryButton
              title={t("Mark complete")}
              icon="checkmark-circle"
              onPress={() => runAction("status", () => setServiceStatus(serviceId, SERVICE_STATUS.COMPLETED), t("Work done"))}
              loading={busyKey === "status"}
              disabled={!isOnline || busyKey !== null}
              testID="service-mark-complete"
            />
          )}
          {!isOnline ? <OfflineNote what={t("changing a service")} /> : null}
        </>
      ) : null}
    </Screen>
  );
}

function Row({ label, value }) {
  return (
    <>
      <Text style={[typography.label, styles.rowLabel]}>{label}</Text>
      <Text style={[typography.body, styles.rowValue]}>{value}</Text>
    </>
  );
}

const styles = StyleSheet.create({
  pills: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.sm },
  rowLabel: { marginTop: spacing.md },
  rowValue: { marginTop: spacing.xs },
  subtask: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.sm, minHeight: layout.minTap },
  subtaskTitle: { flex: 1 },
  subtaskDone: { color: colors.textSecondary, textDecorationLine: "line-through" },
  edit: { width: layout.minTap, height: layout.minTap, alignItems: "center", justifyContent: "center" },
});

export default ServiceDetailScreen;
