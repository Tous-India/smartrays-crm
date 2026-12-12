import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SCREENS } from "../constants/screens.constants";
import FieldHomeScreen from "../modules/field/screens/FieldHomeScreen";
import FieldCaptureScreen from "../modules/field/screens/FieldCaptureScreen";
import MyWorkScreen from "../modules/field/screens/MyWorkScreen";
import FieldJobScreen from "../modules/field/screens/FieldJobScreen";
import JobPhotoScreen from "../modules/field/screens/JobPhotoScreen";
import FieldLeaveScreen from "../modules/field/screens/FieldLeaveScreen";
import QuickClaimScreen from "../modules/field/screens/QuickClaimScreen";
import FieldMeScreen from "../modules/field/screens/FieldMeScreen";
import SetupWizardScreen from "../modules/setup/screens/SetupWizardScreen";
import SetupCheckScreen from "../modules/setup/screens/SetupCheckScreen";
import LanguageScreen from "../modules/setup/screens/LanguageScreen";
import { useSetupDone } from "../modules/setup/phoneSetup";
import TrackingDisclosureScreen from "../modules/tracking/screens/TrackingDisclosureScreen";
import BatteryGuidanceScreen from "../modules/tracking/screens/BatteryGuidanceScreen";
import NotificationsScreen from "../modules/notifications/screens/NotificationsScreen";
import AttendanceHistoryScreen from "../modules/me/screens/AttendanceHistoryScreen";
import PayslipsScreen from "../modules/me/screens/PayslipsScreen";
import MyExpensesScreen from "../modules/expenses/screens/MyExpensesScreen";
import ClaimExpenseScreen from "../modules/expenses/screens/ClaimExpenseScreen";
import LeadsScreen from "../modules/sales/screens/LeadsScreen";
import LeadDetailScreen from "../modules/sales/screens/LeadDetailScreen";
import AddLeadScreen from "../modules/sales/screens/AddLeadScreen";
import PaymentsScreen from "../modules/money/screens/PaymentsScreen";
import ExpensesOfficeScreen from "../modules/money/screens/ExpensesOfficeScreen";
import MoneyScreen from "../modules/money/screens/MoneyScreen";
import ProjectsScreen from "../modules/money/screens/ProjectsScreen";
import ProjectDetailScreen from "../modules/money/screens/ProjectDetailScreen";
import ProjectEntryScreen from "../modules/money/screens/ProjectEntryScreen";
import PayrollScreen from "../modules/office/screens/PayrollScreen";
import PayrollMonthScreen from "../modules/office/screens/PayrollMonthScreen";
import CustomerDetailScreen from "../modules/sales/screens/CustomerDetailScreen";
// Customers and service in the field app (2026-12-11, app B3).
import CustomersScreen from "../modules/sales/screens/CustomersScreen";
import CustomerEditScreen from "../modules/sales/screens/CustomerEditScreen";
import ContactFormScreen from "../modules/sales/screens/ContactFormScreen";
import AmcListScreen from "../modules/amc/screens/AmcListScreen";
import AmcDetailScreen from "../modules/amc/screens/AmcDetailScreen";
import ServicesScreen from "../modules/services/screens/ServicesScreen";
import ServiceDetailScreen from "../modules/services/screens/ServiceDetailScreen";
import ServiceFormScreen from "../modules/team/screens/ServiceFormScreen";
import ComplaintsScreen from "../modules/complaints/screens/ComplaintsScreen";
import ComplaintDetailScreen from "../modules/complaints/screens/ComplaintDetailScreen";
import AssignComplaintScreen from "../modules/complaints/screens/AssignComplaintScreen";
import ComplaintPhotoScreen from "../modules/complaints/screens/ComplaintPhotoScreen";
import VisitPhotoScreen from "../modules/visits/screens/VisitPhotoScreen";
import SiteSurveyScreen from "../modules/survey/screens/SiteSurveyScreen";
import NewComplaintScreen from "../modules/complaints/screens/NewComplaintScreen";
// App parity B2 (2026-12-11): edit a lead, convert it, assign a site visit.
import LeadFormScreen from "../modules/sales/screens/LeadFormScreen";
import ConvertLeadScreen from "../modules/sales/screens/ConvertLeadScreen";
import AssignVisitScreen from "../modules/visits/screens/AssignVisitScreen";
import MyTeamScreen from "../modules/hr/screens/MyTeamScreen";
import useMyPermissions from "../hooks/useMyPermissions";
import TabsLoading from "../components/TabsLoading";
import { tabBarOptions, tabScreenLayout } from "./tabBarOptions";
import { t } from "../i18n";

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const TAB_ICONS = {
  [SCREENS.FIELD_HOME_TAB]: ["home", "home-outline"],
  [SCREENS.FIELD_WORK_TAB]: ["briefcase", "briefcase-outline"],
  [SCREENS.FIELD_LEAVE_TAB]: ["calendar", "calendar-outline"],
  [SCREENS.FIELD_MESSAGES_TAB]: ["chatbubbles", "chatbubbles-outline"],
  [SCREENS.FIELD_ME_TAB]: ["person", "person-outline"],
};

// A tab's copy of a stack screen: no back arrow (`asTab`), the bar stays.
const AS_TAB = { asTab: true };

/**
 * The field app's bottom tabs (2026-12-12, app redesign v2, owner's spec):
 * Home · Work · Leave · Messages · Me for every role — employee, sales
 * associate and accountant alike. A sales associate's leads and an
 * accountant's money screens are rows inside Work (tabs.config.js
 * fieldWorkExtras) and quick actions on Home. Every screen is still
 * registered in the stack below, so notifications land where they did.
 */
export function FieldTabs() {
  const { permissions, error } = useMyPermissions();
  const insets = useSafeAreaInsets();

  // Wait for the permissions once, so Home and Work draw with the right rows.
  if (!permissions && !error) return <TabsLoading />;

  return (
    <Tab.Navigator screenLayout={tabScreenLayout} screenOptions={tabBarOptions({ icons: TAB_ICONS, insets, messagesRoute: SCREENS.FIELD_MESSAGES_TAB })}>
      <Tab.Screen name={SCREENS.FIELD_HOME_TAB} component={FieldHomeScreen} options={{ title: t("Home"), tabBarButtonTestID: "tab-home" }} />
      <Tab.Screen name={SCREENS.FIELD_WORK_TAB} component={MyWorkScreen} initialParams={AS_TAB} options={{ title: t("Work"), tabBarButtonTestID: "tab-work" }} />
      <Tab.Screen name={SCREENS.FIELD_LEAVE_TAB} component={FieldLeaveScreen} initialParams={AS_TAB} options={{ title: t("Leave"), tabBarButtonTestID: "tab-leave" }} />
      <Tab.Screen name={SCREENS.FIELD_MESSAGES_TAB} component={NotificationsScreen} initialParams={AS_TAB} options={{ title: t("Messages"), tabBarButtonTestID: "tab-messages" }} />
      <Tab.Screen name={SCREENS.FIELD_ME_TAB} component={FieldMeScreen} initialParams={AS_TAB} options={{ title: t("Me"), tabBarButtonTestID: "tab-me" }} />
    </Tab.Navigator>
  );
}

/**
 * The field staff's app (2026-12-08, owner's tap-only brief — employees and
 * sales associates): no tab bar. Home is four big tiles (FieldHomeScreen);
 * each opens a big-picture flow, and Back comes home.
 *
 *   Check In / Out  → FieldCaptureScreen (registered as SCREENS.CAPTURE, so the
 *                     tracking disclosure's "go on to check in" lands here too)
 *   My Work         → MyWorkScreen → FieldJobScreen → JobPhotoScreen (Mark done)
 *   Leave           → FieldLeaveScreen
 *   Me              → FieldMeScreen → expense claim, hours, payslips, messages,
 *                     language, setup check
 *
 * First-time setup opens first on a phone where it was never finished.
 * Managers and admins keep the fuller app (ManagerNavigator).
 *
 * 2026-12-11 (redesign B1): SCREENS.FIELD_HOME is now FieldTabs — a bottom
 * tab bar per role with the logo header and bell, Home first. Every screen
 * below is still registered in this stack, so the tiles, the setup wizard
 * and notifications land exactly where they did.
 */
function EmployeeNavigator() {
  const setupDone = useSetupDone();

  if (setupDone === null) {
    return null;
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }} initialRouteName={setupDone ? SCREENS.FIELD_HOME : SCREENS.SETUP_WIZARD}>
      <Stack.Screen name={SCREENS.FIELD_HOME} component={FieldTabs} />
      <Stack.Screen name={SCREENS.SETUP_WIZARD} component={SetupWizardScreen} initialParams={{ home: SCREENS.FIELD_HOME }} />
      <Stack.Screen name={SCREENS.CAPTURE} component={FieldCaptureScreen} />
      <Stack.Screen name={SCREENS.MY_WORK} component={MyWorkScreen} />
      <Stack.Screen name={SCREENS.FIELD_JOB} component={FieldJobScreen} />
      <Stack.Screen name={SCREENS.JOB_PHOTO} component={JobPhotoScreen} />
      <Stack.Screen name={SCREENS.FIELD_LEAVE} component={FieldLeaveScreen} />
      <Stack.Screen name={SCREENS.QUICK_CLAIM} component={QuickClaimScreen} />
      <Stack.Screen name={SCREENS.FIELD_ME} component={FieldMeScreen} />
      <Stack.Screen name={SCREENS.SETUP_CHECK} component={SetupCheckScreen} />
      <Stack.Screen name={SCREENS.LANGUAGE} component={LanguageScreen} />
      <Stack.Screen name={SCREENS.TRACKING_DISCLOSURE} component={TrackingDisclosureScreen} />
      <Stack.Screen name={SCREENS.BATTERY_GUIDANCE} component={BatteryGuidanceScreen} />
      <Stack.Screen name={SCREENS.NOTIFICATIONS} component={NotificationsScreen} />
      <Stack.Screen name={SCREENS.ATTENDANCE_HISTORY} component={AttendanceHistoryScreen} />
      <Stack.Screen name={SCREENS.PAYSLIPS} component={PayslipsScreen} />
      <Stack.Screen name={SCREENS.MY_EXPENSES} component={MyExpensesScreen} />
      <Stack.Screen name={SCREENS.CLAIM_EXPENSE} component={ClaimExpenseScreen} />
      {/* 2026-12-10: a sales associate's lead notification opens the lead. */}
      <Stack.Screen name={SCREENS.LEADS} component={LeadsScreen} />
      <Stack.Screen name={SCREENS.LEAD_DETAIL} component={LeadDetailScreen} />
      <Stack.Screen name={SCREENS.ADD_LEAD} component={AddLeadScreen} />
      {/* 2026-12-11: the accountant's money screens, opened from Me by permission
          (payments.view, expenses.view_all, projects). Read only, as for managers. */}
      <Stack.Screen name={SCREENS.PAYMENTS} component={PaymentsScreen} />
      <Stack.Screen name={SCREENS.EXPENSES_OFFICE} component={ExpensesOfficeScreen} />
      <Stack.Screen name={SCREENS.MONEY} component={MoneyScreen} />
      <Stack.Screen name={SCREENS.PROJECTS} component={ProjectsScreen} />
      <Stack.Screen name={SCREENS.PROJECT_DETAIL} component={ProjectDetailScreen} />
      {/* 2026-12-11 (app parity B4): money received / a project expense, and payroll read only (payroll.run). */}
      <Stack.Screen name={SCREENS.PROJECT_ENTRY} component={ProjectEntryScreen} />
      <Stack.Screen name={SCREENS.PAYROLL_OFFICE} component={PayrollScreen} />
      <Stack.Screen name={SCREENS.PAYROLL_MONTH} component={PayrollMonthScreen} />
      <Stack.Screen name={SCREENS.CUSTOMER_DETAIL} component={CustomerDetailScreen} />
      {/* 2026-12-11 (app B3): customers (customers.view), complaints for everyone (assigners
          assign and share the link), services with their subtasks, and AMC (amc.view) —
          opened from Me, from My Work's "Details", and from notifications. */}
      <Stack.Screen name={SCREENS.CUSTOMERS} component={CustomersScreen} />
      <Stack.Screen name={SCREENS.CUSTOMER_EDIT} component={CustomerEditScreen} />
      <Stack.Screen name={SCREENS.CONTACT_FORM} component={ContactFormScreen} />
      <Stack.Screen name={SCREENS.AMC_LIST} component={AmcListScreen} />
      <Stack.Screen name={SCREENS.AMC_DETAIL} component={AmcDetailScreen} />
      <Stack.Screen name={SCREENS.AMC_SERVICE_DETAIL} component={ServiceDetailScreen} />
      <Stack.Screen name={SCREENS.SERVICES} component={ServicesScreen} initialParams={{ withBack: true }} />
      <Stack.Screen name={SCREENS.SERVICE_DETAIL} component={ServiceDetailScreen} />
      <Stack.Screen name={SCREENS.SERVICE_FORM} component={ServiceFormScreen} />
      <Stack.Screen name={SCREENS.COMPLAINTS} component={ComplaintsScreen} />
      <Stack.Screen name={SCREENS.COMPLAINT_DETAIL} component={ComplaintDetailScreen} />
      <Stack.Screen name={SCREENS.ASSIGN_COMPLAINT} component={AssignComplaintScreen} />
      <Stack.Screen name={SCREENS.COMPLAINT_PHOTO} component={ComplaintPhotoScreen} />
      <Stack.Screen name={SCREENS.VISIT_PHOTO} component={VisitPhotoScreen} />
      {/* 2026-12-11: the site survey after a visit (My Work), and a new complaint (Service department, from Me). */}
      <Stack.Screen name={SCREENS.SITE_SURVEY} component={SiteSurveyScreen} />
      <Stack.Screen name={SCREENS.NEW_COMPLAINT} component={NewComplaintScreen} />
      <Stack.Screen name={SCREENS.EDIT_LEAD} component={LeadFormScreen} />
      <Stack.Screen name={SCREENS.CONVERT_LEAD} component={ConvertLeadScreen} />
      <Stack.Screen name={SCREENS.ASSIGN_VISIT} component={AssignVisitScreen} />
      {/* 2026-12-11 (app parity B5): Me → My team. */}
      <Stack.Screen name={SCREENS.MY_TEAM} component={MyTeamScreen} />
    </Stack.Navigator>
  );
}

export default EmployeeNavigator;
