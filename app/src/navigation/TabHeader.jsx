import { useEffect } from "react";
import { useIsFocused } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppHeader from "../components/AppHeader";
import { refreshUnread, useUnreadCount } from "../modules/notifications/unreadStore";

/**
 * The header React Navigation draws above every tab (2026-12-12, app
 * redesign v2): the logo, and the bell with the unread count, which opens
 * the Messages tab. The count is read again whenever a tab comes into view.
 */
function TabHeader({ navigation, messagesRoute }) {
  const unread = useUnreadCount();
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (focused) {
      refreshUnread();
    }
  }, [focused]);

  return <AppHeader unread={unread} topInset={insets.top} onBell={() => navigation.navigate(messagesRoute)} />;
}

/** `header` option for a tab navigator: `tabHeader({ messagesRoute })`. */
export function tabHeader({ messagesRoute } = {}) {
  return (props) => <TabHeader {...props} messagesRoute={messagesRoute} />;
}

export default TabHeader;
