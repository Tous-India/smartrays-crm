import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import SegmentedControl from "../../../components/SegmentedControl";
import { notificationKind } from "../notificationKinds";
import { daysFromToday } from "../../../utils/date.utils";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import SectionTitle from "../../../components/SectionTitle";
import ListState from "../../../components/ListState";
import LinkText from "../../../components/LinkText";
import useServerData from "../../../hooks/useServerData";
import { listNotifications, markAllNotificationsRead, markNotificationRead } from "../api/notificationApi";
import { rootRouteForNotification } from "../../push/pushNavigation";
import { formatDate, formatTime } from "../../../utils/date.utils";
import { colors, layout, radius, spacing, typography } from "../../../theme";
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
 *
 * 2026-12-12 (app redesign v2): also the Messages tab (`asTab`: no back
 * arrow), drawn as list rows in white groups — navy icons, one line, the
 * time under it, a navy dot when unread.
 */
function NotificationsScreen({ navigation, route }) {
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
        title={t("Messages")}
        subtitle={unread > 0 ? t("{count} unread", { count: unread }) : t("All read")}
        onBack={route?.params?.asTab ? undefined : () => navigation.goBack()}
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
            <SectionTitle title={group.title} />
            <View style={styles.group}>
              {group.rows.map((notification, index) => {
                const kind = notificationKind(notification.type);
                return (
                  <Pressable
                    key={notification._id}
                    onPress={() => open(notification)}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.row, index > 0 && styles.divider, pressed && styles.pressed]}
                    testID={`notification-${notification._id}`}
                  >
                    <View style={styles.icon}>
                      <Ionicons name={kind.icon} size={20} color={colors.brandNavy} />
                    </View>
                    <View style={styles.body}>
                      <Text style={[styles.message, !notification.isRead && styles.unreadText]}>{messageOf(notification)}</Text>
                      <Text style={styles.when}>
                        {formatDate(notification.createdAt)} · {formatTime(notification.createdAt)}
                      </Text>
                    </View>
                    {!notification.isRead ? <View style={styles.dot} testID={`notification-unread-${notification._id}`} /> : null}
                  </Pressable>
                );
              })}
            </View>
          </View>
          ))
        : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.cardBorder, overflow: "hidden", marginBottom: spacing.lg },
  row: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md, minHeight: layout.listItem, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  divider: { borderTopWidth: 1, borderTopColor: colors.cardBorder },
  pressed: { backgroundColor: colors.pressed },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.brandNavy, marginTop: 8 },
  icon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.navyTint, alignItems: "center", justifyContent: "center" },
  filter: { marginBottom: spacing.md },
  body: { flex: 1 },
  message: { ...typography.small, color: colors.textPrimary },
  unreadText: { fontWeight: "600" },
  when: { ...typography.caption, marginTop: spacing.xs },
});

export default NotificationsScreen;
