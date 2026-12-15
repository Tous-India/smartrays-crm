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
import LeaveApprovalsScreen from "../modules/office/screens/LeaveApprovalsScreen";
import useSessionStore from "../store/sessionStore";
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
import NotificationsScreen from "../modules/notifications/screens/NotificationsScreen";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import useMyPermissions from "../hooks/useMyPermissions";
import TabsLoading from "../components/TabsLoading";
import { HIDDEN_TAB, tabBarOptions, tabScreenLayout } from "./tabBarOptions";
import { t } from "../i18n";

/**
 * The office app's bottom tabs (managers and admins) — 2026-12-12, app
 * redesign v2, owner's spec: Home · Work · Leave · Messages · Me, the same
 * five as the field app. Work opens on a list of every work screen this
 * person may open (services, complaints, AMC, sales, money, team, office);
 * each tab that drills down owns a small stack, so Back inside a tab never
 * leaves it. Full-screen flows that hide the bar live in the role navigator
 * above this one.
 *
 * The old Team, Sales and Money tabs stay registered but are not drawn, so a
 * notification that lands on them (a staff location alert → Team) still works.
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
      {/* 2026-12-12 (app redesign v2): Work opens on its list of work screens. */}
      <ServicesStack.Screen name={SCREENS.WORK_HUB} component={HubScreen} initialParams={{ hub: "work" }} />
      <ServicesStack.Screen name={SCREENS.SERVICES} component={ServicesScreen} initialParams={{ withBack: true }} />
      <ServicesStack.Screen name={SCREENS.SERVICE_DETAIL} component={ServiceDetailScreen} />
      <ServicesStack.Screen name={SCREENS.COMPLAINTS} component={ComplaintsScreen} />
      <ServicesStack.Screen name={SCREENS.COMPLAINT_DETAIL} component={ComplaintDetailScreen} />
      <ServicesStack.Screen name={SCREENS.ASSIGN_COMPLAINT} component={AssignComplaintScreen} />
      {/* The team, now a row of Work (the Team tab left the bar). */}
      <ServicesStack.Screen name={SCREENS.TEAM} component={TeamScreen} initialParams={{ withBack: true }} />
      <ServicesStack.Screen name={SCREENS.TEAM_MEMBER_DAY} component={TeamMemberDayScreen} />
      <ServicesStack.Screen name={SCREENS.PERSON_DAY} component={PersonDayScreen} />
      <ServicesStack.Screen name={SCREENS.TEAM_SERVICE_DETAIL} component={ServiceDetailScreen} />
      <ServicesStack.Screen name={SCREENS.SERVICE_FORM} component={ServiceFormScreen} />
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

// An admin takes no leave of their own (the server refuses it): their Leave tab
// is the requests waiting for an answer (2026-12-15).
function LeaveTab() {
  const isAdmin = useSessionStore((state) => state.user?.role === "admin");
  return (
    <LeaveStack.Navigator screenOptions={NO_HEADER}>
      {isAdmin ? <LeaveStack.Screen name={SCREENS.LEAVE_APPROVALS} component={LeaveApprovalsScreen} initialParams={{ asTab: true }} /> : null}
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
  [SCREENS.SERVICES_TAB]: ["briefcase", "briefcase-outline"],
  [SCREENS.LEAVE_TAB]: ["calendar", "calendar-outline"],
  [SCREENS.MESSAGES_TAB]: ["chatbubbles", "chatbubbles-outline"],
  [SCREENS.ME_TAB]: ["person", "person-outline"],
};

const AS_TAB = { asTab: true };

function MainTabs() {
  const { permissions, error } = useMyPermissions();
  const insets = useSafeAreaInsets();

  // Wait for the permissions once, so Work and Home draw with the right rows.
  if (!permissions && !error) return <TabsLoading />;

  return (
    <Tab.Navigator screenLayout={tabScreenLayout} screenOptions={tabBarOptions({ icons: TAB_ICONS, insets, messagesRoute: SCREENS.MESSAGES_TAB })}>
      <Tab.Screen name={SCREENS.HOME} component={HomeScreen} options={{ title: t("Home"), tabBarButtonTestID: "tab-home" }} />
      <Tab.Screen name={SCREENS.SERVICES_TAB} component={ServicesTab} options={{ title: t("Work"), tabBarButtonTestID: "tab-work" }} />
      <Tab.Screen name={SCREENS.LEAVE_TAB} component={LeaveTab} options={{ title: t("Leave"), tabBarButtonTestID: "tab-leave" }} />
      <Tab.Screen name={SCREENS.MESSAGES_TAB} component={NotificationsScreen} initialParams={AS_TAB} options={{ title: t("Messages"), tabBarButtonTestID: "tab-messages" }} />
      <Tab.Screen name={SCREENS.ME_TAB} component={MeTab} options={{ title: t("Me"), tabBarButtonTestID: "tab-me" }} />
      {/* Registered, not drawn: notifications and older links land here. */}
      <Tab.Screen name={SCREENS.TEAM_TAB} component={TeamTab} options={{ title: t("Team"), ...HIDDEN_TAB }} />
      <Tab.Screen name={SCREENS.SALES_TAB} component={SalesTab} options={{ title: t("Sales"), ...HIDDEN_TAB }} />
      <Tab.Screen name={SCREENS.MONEY_TAB} component={MoneyTab} options={{ title: t("Money"), ...HIDDEN_TAB }} />
    </Tab.Navigator>
  );
}

/** The office app's tabs, for managers and admins. */
export function ManagerTabs() {
  return <MainTabs />;
}

export default MainTabs;
