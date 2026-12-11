import Ionicons from "@react-native-vector-icons/ionicons";
import { colors, layout } from "../theme";
import { tabHeader } from "./TabHeader";
import { InTabContext } from "../components/useScreenEdges";

/**
 * The one look of the bottom tab bar, for both apps (2026-12-11, redesign
 * B1): white, the CRM's ink line on top, navy for the tab you are on, big
 * icons and short words, and 64dp tall above the phone's own buttons. Every
 * tab gets the logo header with the bell (TabHeader).
 */
export function tabBarOptions({ icons, insets, meRoute }) {
  return ({ route }) => ({
    header: tabHeader({ meRoute }),
    headerShown: true,
    tabBarIcon: ({ focused, color }) => {
      const [active, inactive] = icons[route.name] || ["ellipse", "ellipse-outline"];
      return <Ionicons name={focused ? active : inactive} size={26} color={color} />;
    },
    tabBarActiveTintColor: colors.brandNavy,
    tabBarInactiveTintColor: colors.textSecondary,
    tabBarStyle: {
      backgroundColor: colors.card,
      borderTopColor: colors.cardBorder,
      height: layout.tabBar + (insets?.bottom || 0),
      paddingTop: 6,
      paddingBottom: (insets?.bottom || 0) + 6,
    },
    tabBarLabelStyle: { fontSize: 13, fontWeight: "700" },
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
