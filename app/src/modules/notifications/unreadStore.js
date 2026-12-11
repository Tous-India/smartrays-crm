import { create } from "zustand";
import { listNotifications } from "./api/notificationApi";
import useSessionStore from "../../store/sessionStore";

/**
 * The unread count behind the bell on every tab's header (2026-12-11,
 * redesign B1). One number for the whole app: every header reads it, and
 * any header coming into view asks the server again (`refreshUnread`), so
 * reading a notification and coming back lowers the count everywhere.
 *
 * A failed read keeps the last count rather than showing 0 — the bell must
 * not claim "nothing new" just because the network blinked.
 */
export const useUnreadStore = create(() => ({ unread: 0 }));

let inFlight = null;

export function refreshUnread() {
  if (!inFlight) {
    inFlight = listNotifications()
      .then((response) => {
        const list = response?.data?.data || [];
        useUnreadStore.setState({ unread: list.filter((notification) => !notification.isRead).length });
      })
      .catch(() => {})
      .finally(() => {
        inFlight = null;
      });
  }

  return inFlight;
}

export function useUnreadCount() {
  return useUnreadStore((state) => state.unread);
}

// One phone, several people: the next person does not inherit the count.
useSessionStore.subscribe((state, previous) => {
  if (state.user?._id !== previous.user?._id) {
    useUnreadStore.setState({ unread: 0 });
  }
});
