import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { SCREENS } from "../constants/screens.constants";
import HomeScreen from "../modules/home/screens/HomeScreen";
import ServicesScreen from "../modules/services/screens/ServicesScreen";
import ServiceDetailScreen from "../modules/services/screens/ServiceDetailScreen";
import ComplaintsScreen from "../modules/complaints/screens/ComplaintsScreen";
import ComplaintDetailScreen from "../modules/complaints/screens/ComplaintDetailScreen";
import AssignComplaintScreen from "../modules/complaints/screens/AssignComplaintScreen";
import LeaveScreen from "../modules/leave/screens/LeaveScreen";
import ApplyLeaveScreen from "../modules/leave/screens/ApplyLeaveScreen";
import MeScreen from "../modules/me/screens/MeScreen";
import AttendanceHistoryScreen from "../modules/me/screens/AttendanceHistoryScreen";
import PayslipsScreen from "../modules/me/screens/PayslipsScreen";
import MyExpensesScreen from "../modules/expenses/screens/MyExpensesScreen";
import ClaimExpenseScreen from "../modules/expenses/screens/ClaimExpenseScreen";
import TeamScreen from "../modules/team/screens/TeamScreen";
import TeamMemberDayScreen from "../modules/team/screens/TeamMemberDayScreen";
import ServiceFormScreen from "../modules/team/screens/ServiceFormScreen";
import PersonDayScreen from "../modules/live/screens/PersonDayScreen";
import HubScreen from "../modules/home/screens/HubScreen";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import useMyPermissions from "../hooks/useMyPermissions";
import TabsLoading from "../components/TabsLoading";
import { managerTabKeys } from "./tabs.config";
import { HIDDEN_TAB, tabBarOptions, tabScreenLayout } from "./tabBarOptions";
import { t } from "../i18n";

/**
 * 2026-12-11 (redesign B1): the tabs are now chosen per role and permission
 * — see MainTabs below and tabs.config.js. The note under this one is the
 * history of the stacks each tab owns.
 *
 * The signed-in app's bottom tabs — Home · Services · Leave · Me for the
 * employee, with Team between Services and Leave for the manager
 * (app-plan.md §3.1; a manager checks in, has services and takes leave
 * exactly as an employee does). Each tab that drills down owns a small
 * stack, so Back inside a tab never leaves it. Full-screen flows that must
 * hide the bar (the camera, the disclosure) live in the role navigator
 * above this one. The Team tab and its screens are registered ONLY in the
 * manager's tabs: an employee has no route to them at all.
 */
const Tab = createBottomTabNavigator();
const ServicesStack = createNativeStackNavigator();
const TeamStack = createNativeStackNavigator();
const LeaveStack = createNativeStackNavigator();
const MeStack = createNativeStackNavigator();
const SalesStack = createNativeStackNavigator();
const MoneyStack = createNativeStackNavigator();

const NO_HEADER = { headerShown: false };

function ServicesTab() {
  return (
    <ServicesStack.Navigator screenOptions={NO_HEADER}>
      <ServicesStack.Screen name={SCREENS.SERVICES} component={ServicesScreen} />
      <ServicesStack.Screen name={SCREENS.SERVICE_DETAIL} component={ServiceDetailScreen} />
      <ServicesStack.Screen name={SCREENS.COMPLAINTS} component={ComplaintsScreen} />
      <ServicesStack.Screen name={SCREENS.COMPLAINT_DETAIL} component={ComplaintDetailScreen} />
      <ServicesStack.Screen name={SCREENS.ASSIGN_COMPLAINT} component={AssignComplaintScreen} />
    </ServicesStack.Navigator>
  );
}

function SalesTab() {
  return (
    <SalesStack.Navigator screenOptions={NO_HEADER}>
      <SalesStack.Screen name={SCREENS.SALES_HUB} component={HubScreen} initialParams={{ hub: "sales" }} />
    </SalesStack.Navigator>
  );
}

function MoneyTab() {
  return (
    <MoneyStack.Navigator screenOptions={NO_HEADER}>
      <MoneyStack.Screen name={SCREENS.MONEY_HUB} component={HubScreen} initialParams={{ hub: "money" }} />
    </MoneyStack.Navigator>
  );
}

function TeamTab() {
  return (
    <TeamStack.Navigator screenOptions={NO_HEADER}>
      <TeamStack.Screen name={SCREENS.TEAM} component={TeamScreen} />
      <TeamStack.Screen name={SCREENS.TEAM_MEMBER_DAY} component={TeamMemberDayScreen} />
      <TeamStack.Screen name={SCREENS.PERSON_DAY} component={PersonDayScreen} />
      <TeamStack.Screen name={SCREENS.TEAM_SERVICE_DETAIL} component={ServiceDetailScreen} />
      <TeamStack.Screen name={SCREENS.SERVICE_FORM} component={ServiceFormScreen} />
    </TeamStack.Navigator>
  );
}

function LeaveTab() {
  return (
    <LeaveStack.Navigator screenOptions={NO_HEADER}>
      <LeaveStack.Screen name={SCREENS.LEAVE} component={LeaveScreen} />
      <LeaveStack.Screen name={SCREENS.APPLY_LEAVE} component={ApplyLeaveScreen} />
    </LeaveStack.Navigator>
  );
}

function MeTab() {
  return (
    <MeStack.Navigator screenOptions={NO_HEADER}>
      <MeStack.Screen name={SCREENS.ME} component={MeScreen} />
      <MeStack.Screen name={SCREENS.ATTENDANCE_HISTORY} component={AttendanceHistoryScreen} />
      <MeStack.Screen name={SCREENS.PAYSLIPS} component={PayslipsScreen} />
      <MeStack.Screen name={SCREENS.MY_EXPENSES} component={MyExpensesScreen} />
      <MeStack.Screen name={SCREENS.CLAIM_EXPENSE} component={ClaimExpenseScreen} />
      {/* 2026-12-11 (redesign B1): Me → My leave, with Back to Me. */}
      <MeStack.Screen name={SCREENS.LEAVE} component={LeaveScreen} />
      <MeStack.Screen name={SCREENS.APPLY_LEAVE} component={ApplyLeaveScreen} />
    </MeStack.Navigator>
  );
}

const TAB_ICONS = {
  [SCREENS.HOME]: ["home", "home-outline"],
  [SCREENS.SALES_TAB]: ["funnel", "funnel-outline"],
  [SCREENS.SERVICES_TAB]: ["construct", "construct-outline"],
  [SCREENS.MONEY_TAB]: ["wallet", "wallet-outline"],
  [SCREENS.TEAM_TAB]: ["people", "people-outline"],
  [SCREENS.LEAVE_TAB]: ["calendar", "calendar-outline"],
  [SCREENS.ME_TAB]: ["person", "person-outline"],
};

/**
 * The office app's tabs (2026-12-11, redesign B1) — see tabs.config.js:
 * Home · Sales · Service · Money · Team by permission, Me as a tab when there
 * is room and always behind the header's person button. Leave (a manager
 * takes leave too) and Me stay registered even when not drawn, so Me →
 * "My leave", a leave or expense notification, and the person button land.
 */
function MainTabs() {
  const { permissions, error } = useMyPermissions();
  const insets = useSafeAreaInsets();
  const keys = managerTabKeys(permissions);
  const meIsTab = keys.includes("me");

  // Draw the bar once, with its final tabs (see the note below).
  if (!permissions && !error) return <TabsLoading />;

  // The tab SET used to change once, when the permissions arrived after sign-in.
  // Changing the routes of a mounted tab navigator crashed react-native-screens
  // on the emulator (2026-12-11, accountant: "addViewAt: failed to insert view
  // ... at index 2", Money tab appeared late, then Me was tapped). A key per
  // tab set rebuilds the navigator cleanly instead.
  return (
    <Tab.Navigator key={keys.join("|")} screenLayout={tabScreenLayout} screenOptions={tabBarOptions({ icons: TAB_ICONS, insets, meRoute: meIsTab ? null : SCREENS.ME_TAB })}>
      <Tab.Screen name={SCREENS.HOME} component={HomeScreen} options={{ title: t("Home"), tabBarButtonTestID: "tab-home" }} />
      {keys.includes("sales") ? <Tab.Screen name={SCREENS.SALES_TAB} component={SalesTab} options={{ title: t("Sales"), tabBarButtonTestID: "tab-sales" }} /> : null}
      <Tab.Screen name={SCREENS.SERVICES_TAB} component={ServicesTab} options={{ title: t("Service"), tabBarButtonTestID: "tab-services" }} />
      {keys.includes("money") ? <Tab.Screen name={SCREENS.MONEY_TAB} component={MoneyTab} options={{ title: t("Money"), tabBarButtonTestID: "tab-money" }} /> : null}
      <Tab.Screen name={SCREENS.TEAM_TAB} component={TeamTab} options={{ title: t("Team"), tabBarButtonTestID: "tab-team" }} />
      <Tab.Screen name={SCREENS.LEAVE_TAB} component={LeaveTab} options={{ title: t("Leave"), ...HIDDEN_TAB }} />
      <Tab.Screen name={SCREENS.ME_TAB} component={MeTab} options={meIsTab ? { title: t("Me"), tabBarButtonTestID: "tab-me" } : { title: t("Me"), ...HIDDEN_TAB }} />
    </Tab.Navigator>
  );
}

/** The office app's tabs, for managers and admins. */
export function ManagerTabs() {
  return <MainTabs />;
}

export default MainTabs;
