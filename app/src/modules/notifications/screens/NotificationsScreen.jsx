import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import SegmentedControl from "../../../components/SegmentedControl";
import { notificationKind } from "../notificationKinds";
import { TONES } from "../../../theme/tones";
import { daysFromToday } from "../../../utils/date.utils";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import ListState from "../../../components/ListState";
import LinkText from "../../../components/LinkText";
import useServerData from "../../../hooks/useServerData";
import { listNotifications, markAllNotificationsRead, markNotificationRead } from "../api/notificationApi";
import { rootRouteForNotification } from "../../push/pushNavigation";
import { formatDate, formatTime } from "../../../utils/date.utils";
import { colors, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";
import { localizeNotification } from "../../../i18n/serverNotifications";
import { confirmDone } from "../../../feedback/feedback";

/** The list's line is the notification's `message`; it is localised as the "body" field. */
function messageOf(notification) {
  return localizeNotification({ title: notification.title, body: notification.message })?.body ?? notification.message;
}

/**
 * Notifications (2026-10-23): everything the server has sent me, newest
 * first — the in-app twin of the web's bell, so nothing depends on push
 * reaching the phone. Unread ones carry a dot; a tap marks it read and opens
 * what it is about (the same routing as tapping the push itself).
 */
function NotificationsScreen({ navigation }) {
  const notifications = useServerData(async () => (await listNotifications()).data.data, { initialData: [] });
  const unread = notifications.data.filter((notification) => !notification.isRead).length;
  // 2026-12-10 (redesign F): Unread / All, and Today / Earlier.
  const [view, setView] = useState("all");
  const shown = notifications.data.filter((notification) => view === "all" || !notification.isRead);
  const groups = [
    { key: "today", title: t("Today"), rows: shown.filter((n) => daysFromToday(n.createdAt) === 0) },
    { key: "earlier", title: t("Earlier"), rows: shown.filter((n) => daysFromToday(n.createdAt) !== 0) },
  ];

  async function open(notification) {
    if (!notification.isRead) {
      markNotificationRead(notification._id).catch(() => {});
    }
    const target = rootRouteForNotification({ type: notification.type, id: notification.relatedEntity?.id ? String(notification.relatedEntity.id) : undefined });
    navigation.navigate(target.name, target.params);
  }

  async function markAll() {
    const marked = await markAllNotificationsRead()
      .then(() => true)
      .catch(() => false);
    if (marked) {
      confirmDone(t("All marked as read"));
    }
    notifications.refetch();
  }

  return (
    <Screen onRefresh={notifications.refetch} refreshing={notifications.isRefreshing} testID="notifications-screen">
      <ScreenHeader
        title={t("Notifications")}
        subtitle={unread > 0 ? t("{count} unread", { count: unread }) : t("All read")}
        onBack={() => navigation.goBack()}
        right={unread > 0 ? <LinkText title={t("Mark all read")} onPress={markAll} testID="notifications-mark-all" /> : null}
      />
      {notifications.data.length ? (
        <View style={styles.filter}>
          <SegmentedControl
            options={[
              { value: "all", label: t("All") },
              { value: "unread", label: `${t("Unread")} (${unread})` },
            ]}
            value={view}
            onChange={setView}
            testID="notifications-view"
          />
        </View>
      ) : null}
      <ListState
        isLoading={notifications.isLoading}
        error={notifications.error}
        onRetry={notifications.refetch}
        isEmpty={!notifications.isLoading && shown.length === 0}
        emptyText={view === "unread" && notifications.data.length ? t("Nothing unread.") : t("No notifications yet.")}
        testID="notifications-list"
      />
      {!notifications.isLoading && !notifications.error
        ? groups.filter((group) => group.rows.length).map((group) => (
          <View key={group.key}>
            <Text style={[typography.label, styles.group]}>{group.title}</Text>
            {group.rows.map((notification) => {
            const kind = notificationKind(notification.type);
            const tone = TONES[kind.tone];
            return (
            <Card key={notification._id} onPress={() => open(notification)} testID={`notification-${notification._id}`}>
              <View style={styles.row}>
                <View style={[styles.icon, { backgroundColor: tone.bg, borderColor: tone.border }]}>
                  <Ionicons name={kind.icon} size={20} color={tone.fg} />
                </View>
                <View style={styles.body}>
                  <Text style={[typography.body, !notification.isRead && styles.unreadText]}>{messageOf(notification)}</Text>
                  <Text style={[typography.small, styles.when]}>
                    {formatDate(notification.createdAt)} · {formatTime(notification.createdAt)}
                  </Text>
                </View>
                {!notification.isRead ? <View style={styles.dot} testID={`notification-unread-${notification._id}`} /> : null}
              </View>
            </Card>
            );
            })}
          </View>
          ))
        : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.brandNavy, marginTop: 6 },
  icon: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  filter: { marginBottom: spacing.md },
  group: { marginTop: spacing.sm, marginBottom: spacing.sm },
  body: { flex: 1 },
  unreadText: { fontWeight: "600" },
  when: { marginTop: spacing.xs },
});

export default NotificationsScreen;
