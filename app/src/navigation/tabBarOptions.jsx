import Ionicons from "@react-native-vector-icons/ionicons";
import { FONT_FAMILY, colors, layout } from "../theme";
import { tabHeader } from "./TabHeader";
import { InTabContext } from "../components/useScreenEdges";

/**
 * The one look of the bottom tab bar, for both apps (2026-12-12, app
 * redesign v2, owner's spec): white, the CRM's thin line on top, at most
 * five tabs — Home · Work · Leave · Messages · Me. Navy for the tab you are
 * on, grey for the rest, 24dp line icons, labels in Inter 11sp (the one
 * place below 12: the owner's tab-bar size). Every tab gets the compact
 * header with the logo and the bell (TabHeader).
 */
export const TAB_LABEL_SIZE = 11;

export function tabBarOptions({ icons, insets, messagesRoute }) {
  return ({ route }) => ({
    header: tabHeader({ messagesRoute }),
    headerShown: true,
    tabBarIcon: ({ focused, color }) => {
      const [active, inactive] = icons[route.name] || ["ellipse", "ellipse-outline"];
      return <Ionicons name={focused ? active : inactive} size={24} color={color} />;
    },
    // The owner's 11sp labels stay 11sp on a phone set to large text, so "Messages" fits.
    tabBarAllowFontScaling: false,
    tabBarActiveTintColor: colors.brandNavy,
    tabBarInactiveTintColor: colors.textMuted,
    tabBarStyle: {
      backgroundColor: colors.card,
      borderTopColor: colors.cardBorder,
      height: layout.tabBar + (insets?.bottom || 0),
      paddingTop: 8,
      paddingBottom: (insets?.bottom || 0) + 8,
    },
    tabBarLabelStyle: { fontFamily: FONT_FAMILY, fontSize: TAB_LABEL_SIZE, fontWeight: "600", marginTop: 2 },
    // Each tab is its own stack; leaving and returning shows it where it was.
    popToTopOnBlur: false,
  });
}

/**
 * The navigator's `screenLayout`: tells every screen inside a tab that the
 * header and the tab bar already keep it clear of the phone's edges.
 */
export function tabScreenLayout({ children }) {
  return <InTabContext.Provider value>{children}</InTabContext.Provider>;
}

/** Options for a tab that is registered (a notification can land on it) but not drawn in the bar. */
export const HIDDEN_TAB = { tabBarButton: () => null, tabBarItemStyle: { display: "none" } };
