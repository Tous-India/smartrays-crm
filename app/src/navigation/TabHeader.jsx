import { useEffect } from "react";
import { useIsFocused } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AppHeader from "../components/AppHeader";
import { refreshUnread, useUnreadCount } from "../modules/notifications/unreadStore";
import { SCREENS } from "../constants/screens.constants";

/**
 * The header React Navigation draws above every tab (2026-12-11, redesign
 * B1): the logo, the bell with the unread count, and — when Me is not a tab
 * of its own (`meRoute`) — a person button that opens it. The count is read
 * again whenever a tab comes into view.
 */
function TabHeader({ navigation, meRoute }) {
  const unread = useUnreadCount();
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (focused) {
      refreshUnread();
    }
  }, [focused]);

  return (
    <AppHeader
      unread={unread}
      topInset={insets.top}
      onBell={() => navigation.navigate(SCREENS.NOTIFICATIONS)}
      onMe={meRoute ? () => navigation.navigate(meRoute) : undefined}
    />
  );
}

/** `header` option for a tab navigator: `tabHeader({ meRoute })`. */
export function tabHeader({ meRoute } = {}) {
  return (props) => <TabHeader {...props} meRoute={meRoute} />;
}

export default TabHeader;
