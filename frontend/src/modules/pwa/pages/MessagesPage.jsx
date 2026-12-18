import { Button, Empty, Skeleton } from "antd";
import { useNavigate } from "react-router-dom";
import useNotifications from "../../notification/hooks/useNotifications";
import { routeForNotification } from "../../notification/notificationRoutes";
import { timeAgo } from "../../notification/components/NotificationBell";
import { HubTitle } from "../HubList";

/**
 * The Messages tab (iPhone PWA, Step 2) — the Android app's Messages tab:
 * every CRM notification, newest first. Same data and the same click target
 * as the header bell and a tapped push.
 */
export default function MessagesPage() {
  const navigate = useNavigate();
  const { notifications, unreadCount, isLoading, markAsRead, markAllAsRead } = useNotifications();

  async function open(notification) {
    if (!notification.isRead) await markAsRead(notification._id);
    const target = routeForNotification(notification);
    if (target) navigate(target);
  }

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4" data-testid="messages-page">
      <div className="flex items-end justify-between gap-3">
        <HubTitle sub={unreadCount ? `${unreadCount} unread` : "All read"}>Messages</HubTitle>
        {unreadCount > 0 && (
          <Button size="small" onClick={markAllAsRead} data-testid="messages-read-all">
            Mark all as read
          </Button>
        )}
      </div>
      <section className="overflow-hidden rounded-xl border border-ink-200 bg-white shadow-card">
        {isLoading ? (
          <div className="p-4"><Skeleton active paragraph={{ rows: 3 }} /></div>
        ) : notifications.length === 0 ? (
          <Empty description="No messages yet" image={Empty.PRESENTED_IMAGE_SIMPLE} className="!py-10" />
        ) : (
          <ul className="m-0 list-none divide-y divide-ink-100 p-0">
            {notifications.map((n) => (
              <li key={n._id}>
                <button
                  type="button"
                  onClick={() => open(n)}
                  className={`flex w-full cursor-pointer items-start gap-3 border-0 px-4 py-3 text-start ${n.isRead ? "bg-white" : "bg-navy-50/60"}`}
                  data-testid="message-row"
                >
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.isRead ? "bg-transparent" : "bg-navy-700"}`} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[15px] leading-5 ${n.isRead ? "text-ink-700" : "font-semibold text-ink-900"}`}>{n.message}</span>
                    <span className="mt-0.5 block text-xs text-ink-500">{timeAgo(n.createdAt)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
