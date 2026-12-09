import { navy, green, ink, canvas, tones, radius, shadow, fontFamily } from "./tokens";

/**
 * Ant Design theme for the whole app, built only from `tokens.js` (UI redesign
 * 2026-12). Passed once to <ConfigProvider theme> in App.jsx, so Ant components
 * inherit the look instead of being restyled one by one.
 *
 * Kept from before (see the history in git): Select's selected/active option
 * and Table's selected row use a readable pale blue — the colours Ant derives
 * from a navy seed land on a muddy low-contrast grey-blue.
 */
const antdTheme = {
  token: {
    colorPrimary: navy[700],
    colorLink: navy[700],
    colorLinkHover: navy[500],
    colorSuccess: tones.success.solid,
    colorWarning: tones.warning.solid,
    colorError: "#d92d20",
    colorInfo: navy[600],
    colorText: ink[900],
    colorTextSecondary: ink[600],
    colorTextTertiary: ink[500],
    colorTextQuaternary: ink[400],
    colorBorder: ink[300],
    colorBorderSecondary: ink[200],
    colorSplit: ink[200],
    colorBgLayout: canvas,
    colorBgContainer: ink[0],
    colorFillAlter: ink[50],
    colorFillSecondary: ink[100],
    fontFamily: fontFamily.sans,
    fontSize: 14,
    fontSizeHeading1: 30,
    fontSizeHeading2: 24,
    fontSizeHeading3: 20,
    fontSizeHeading4: 16,
    fontWeightStrong: 600,
    borderRadius: radius.md,
    borderRadiusLG: radius.lg,
    borderRadiusSM: radius.sm,
    boxShadow: shadow.overlay,
    boxShadowSecondary: shadow.overlay,
    boxShadowTertiary: shadow.card,
    controlOutline: "rgba(22, 59, 120, 0.12)",
    wireframe: false,
  },
  components: {
    Layout: {
      bodyBg: canvas,
      headerBg: ink[0],
      headerHeight: 64,
      headerPadding: "0 24px",
      siderBg: navy[950],
      lightSiderBg: ink[0],
    },
    Menu: {
      darkItemBg: "transparent",
      darkSubMenuItemBg: "transparent",
      darkItemColor: "rgba(255, 255, 255, 0.78)",
      darkItemHoverColor: "#ffffff",
      darkItemHoverBg: "rgba(255, 255, 255, 0.06)",
      darkItemSelectedBg: "rgba(255, 255, 255, 0.10)",
      darkItemSelectedColor: "#ffffff",
      darkGroupTitleColor: "rgba(255, 255, 255, 0.55)",
      itemHeight: 40,
      itemBorderRadius: radius.md,
      itemMarginInline: 12,
      itemMarginBlock: 2,
      iconSize: 16,
      groupTitleFontSize: 11,
    },
    Card: {
      headerFontSize: 15,
      headerFontSizeSM: 14,
      headerHeight: 52,
      headerHeightSM: 44,
      paddingLG: 20,
    },
    Table: {
      headerBg: ink[50],
      headerColor: ink[600],
      headerSplitColor: "transparent",
      headerBorderRadius: radius.lg,
      rowHoverBg: ink[50],
      borderColor: ink[200],
      cellPaddingBlock: 12,
      cellPaddingBlockSM: 8,
      cellPaddingInline: 12, // 16 by default; 12 lets the 9-column Customers table fit at 1440 beside the 248 px sidebar
      rowSelectedBg: "#e6f4ff",
      rowSelectedHoverBg: "#bae0ff",
    },
    Select: {
      optionSelectedBg: "#e6f4ff",
      optionActiveBg: "rgba(0, 0, 0, 0.04)",
    },
    Button: {
      fontWeight: 600,
      primaryShadow: "none",
      defaultShadow: "none",
      dangerShadow: "none",
    },
    Tabs: {
      inkBarColor: navy[700],
      itemSelectedColor: navy[700],
      itemHoverColor: navy[600],
      itemColor: ink[600],
      titleFontSize: 14,
      horizontalItemGutter: 28,
    },
    Segmented: {
      itemSelectedColor: navy[700],
      trackBg: ink[100],
    },
    Tag: {
      defaultBg: tones.neutral.bg,
      defaultColor: tones.neutral.fg,
    },
    Modal: {
      borderRadiusLG: radius.xl,
      titleFontSize: 18,
    },
    Drawer: {
      footerPaddingBlock: 12,
    },
    Statistic: {
      contentFontSize: 26,
      titleFontSize: 13,
    },
    Badge: {
      indicatorHeight: 18,
      textFontSize: 11,
      textFontWeight: 600,
    },
    Progress: {
      defaultColor: navy[700],
    },
    Steps: {
      colorPrimary: navy[700],
    },
    Switch: {
      colorPrimary: green[600],
      colorPrimaryHover: green[700],
    },
  },
};

export default antdTheme;
