import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { SCREENS } from "../constants/screens.constants";
import { ManagerTabs } from "./MainTabs";
import CaptureScreen from "../modules/attendance/screens/CaptureScreen";
import TrackingDisclosureScreen from "../modules/tracking/screens/TrackingDisclosureScreen";
import BatteryGuidanceScreen from "../modules/tracking/screens/BatteryGuidanceScreen";
import VisitPhotoScreen from "../modules/visits/screens/VisitPhotoScreen";
import ComplaintPhotoScreen from "../modules/complaints/screens/ComplaintPhotoScreen";
import NotificationsScreen from "../modules/notifications/screens/NotificationsScreen";
import SetupWizardScreen from "../modules/setup/screens/SetupWizardScreen";
import SetupCheckScreen from "../modules/setup/screens/SetupCheckScreen";
import LanguageScreen from "../modules/setup/screens/LanguageScreen";
import { useSetupDone } from "../modules/setup/phoneSetup";
import LeadsScreen from "../modules/sales/screens/LeadsScreen";
import LeadDetailScreen from "../modules/sales/screens/LeadDetailScreen";
import AddLeadScreen from "../modules/sales/screens/AddLeadScreen";
import CustomersScreen from "../modules/sales/screens/CustomersScreen";
import CustomerDetailScreen from "../modules/sales/screens/CustomerDetailScreen";
// Customers and AMC (2026-12-11, app B3).
import CustomerEditScreen from "../modules/sales/screens/CustomerEditScreen";
import ContactFormScreen from "../modules/sales/screens/ContactFormScreen";
import AmcListScreen from "../modules/amc/screens/AmcListScreen";
import AmcDetailScreen from "../modules/amc/screens/AmcDetailScreen";
import ServiceDetailScreen from "../modules/services/screens/ServiceDetailScreen";
import SiteVisitsScreen from "../modules/visits/screens/SiteVisitsScreen";
import SiteVisitDetailScreen from "../modules/visits/screens/SiteVisitDetailScreen";
import PaymentsScreen from "../modules/money/screens/PaymentsScreen";
import ExpensesOfficeScreen from "../modules/money/screens/ExpensesOfficeScreen";
import MoneyScreen from "../modules/money/screens/MoneyScreen";
import ProjectsScreen from "../modules/money/screens/ProjectsScreen";
import ProjectDetailScreen from "../modules/money/screens/ProjectDetailScreen";
import ProjectEntryScreen from "../modules/money/screens/ProjectEntryScreen";
import AttendanceOfficeScreen from "../modules/office/screens/AttendanceOfficeScreen";
import LeaveApprovalsScreen from "../modules/office/screens/LeaveApprovalsScreen";
import PayrollScreen from "../modules/office/screens/PayrollScreen";
import PayrollMonthScreen from "../modules/office/screens/PayrollMonthScreen";
import ReportsScreen from "../modules/office/screens/ReportsScreen";
import SiteSurveyScreen from "../modules/survey/screens/SiteSurveyScreen";
import NewComplaintScreen from "../modules/complaints/screens/NewComplaintScreen";
// App parity B2 (2026-12-11): edit a lead, convert it, assign a site visit.
import LeadFormScreen from "../modules/sales/screens/LeadFormScreen";
import ConvertLeadScreen from "../modules/sales/screens/ConvertLeadScreen";
import AssignVisitScreen from "../modules/visits/screens/AssignVisitScreen";
import MonthSheetScreen from "../modules/hr/screens/MonthSheetScreen";
import UsersScreen from "../modules/hr/screens/UsersScreen";
import UserDetailScreen from "../modules/hr/screens/UserDetailScreen";
import AddUserScreen from "../modules/hr/screens/AddUserScreen";
import MyTeamScreen from "../modules/hr/screens/MyTeamScreen";

const Stack = createNativeStackNavigator();

/**
 * The manager's app (app-plan.md §2): everything the employee has, plus the
 * Team tab (ManagerTabs). The tab and its screens exist only here — an
 * employee's navigator never registers them, so there is no route for an
 * employee to reach; the server's own gates refuse the endpoints besides.
 *
 * 2026-12-08: managers and admins keep these fuller screens (now in Hindi
 * too), and get the same first-time setup, Setup check and Language screens
 * as field staff (opened from Me).
 */
function ManagerNavigator() {
  const setupDone = useSetupDone();

  if (setupDone === null) {
    return null;
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }} initialRouteName={setupDone ? SCREENS.MAIN_TABS : SCREENS.SETUP_WIZARD}>
      <Stack.Screen name={SCREENS.MAIN_TABS} component={ManagerTabs} />
      <Stack.Screen name={SCREENS.CAPTURE} component={CaptureScreen} />
      <Stack.Screen name={SCREENS.VISIT_PHOTO} component={VisitPhotoScreen} />
      <Stack.Screen name={SCREENS.COMPLAINT_PHOTO} component={ComplaintPhotoScreen} />
      <Stack.Screen name={SCREENS.TRACKING_DISCLOSURE} component={TrackingDisclosureScreen} />
      <Stack.Screen name={SCREENS.BATTERY_GUIDANCE} component={BatteryGuidanceScreen} />
      <Stack.Screen name={SCREENS.NOTIFICATIONS} component={NotificationsScreen} />
      <Stack.Screen name={SCREENS.SETUP_WIZARD} component={SetupWizardScreen} initialParams={{ home: SCREENS.MAIN_TABS }} />
      <Stack.Screen name={SCREENS.SETUP_CHECK} component={SetupCheckScreen} />
      <Stack.Screen name={SCREENS.LANGUAGE} component={LanguageScreen} />
      {/* The CRM on the phone (2026-12-10, app redesign): opened from Home's CRM tiles. */}
      <Stack.Screen name={SCREENS.LEADS} component={LeadsScreen} />
      <Stack.Screen name={SCREENS.LEAD_DETAIL} component={LeadDetailScreen} />
      <Stack.Screen name={SCREENS.ADD_LEAD} component={AddLeadScreen} />
      <Stack.Screen name={SCREENS.CUSTOMERS} component={CustomersScreen} />
      <Stack.Screen name={SCREENS.CUSTOMER_DETAIL} component={CustomerDetailScreen} />
      {/* 2026-12-11 (app B3): edit a customer and its contacts; the AMC list (from the
          Service tab) and one contract, with its cleaning visits. */}
      <Stack.Screen name={SCREENS.CUSTOMER_EDIT} component={CustomerEditScreen} />
      <Stack.Screen name={SCREENS.CONTACT_FORM} component={ContactFormScreen} />
      <Stack.Screen name={SCREENS.AMC_LIST} component={AmcListScreen} />
      <Stack.Screen name={SCREENS.AMC_DETAIL} component={AmcDetailScreen} />
      <Stack.Screen name={SCREENS.AMC_SERVICE_DETAIL} component={ServiceDetailScreen} />
      <Stack.Screen name={SCREENS.SITE_VISITS} component={SiteVisitsScreen} />
      <Stack.Screen name={SCREENS.SITE_VISIT_DETAIL} component={SiteVisitDetailScreen} />
      <Stack.Screen name={SCREENS.PAYMENTS} component={PaymentsScreen} />
      <Stack.Screen name={SCREENS.EXPENSES_OFFICE} component={ExpensesOfficeScreen} />
      <Stack.Screen name={SCREENS.MONEY} component={MoneyScreen} />
      <Stack.Screen name={SCREENS.PROJECTS} component={ProjectsScreen} />
      <Stack.Screen name={SCREENS.PROJECT_DETAIL} component={ProjectDetailScreen} />
      <Stack.Screen name={SCREENS.PROJECT_ENTRY} component={ProjectEntryScreen} />
      <Stack.Screen name={SCREENS.ATTENDANCE_OFFICE} component={AttendanceOfficeScreen} />
      <Stack.Screen name={SCREENS.LEAVE_APPROVALS} component={LeaveApprovalsScreen} />
      <Stack.Screen name={SCREENS.PAYROLL_OFFICE} component={PayrollScreen} />
      <Stack.Screen name={SCREENS.PAYROLL_MONTH} component={PayrollMonthScreen} />
      <Stack.Screen name={SCREENS.REPORTS} component={ReportsScreen} />
      <Stack.Screen name={SCREENS.SITE_SURVEY} component={SiteSurveyScreen} />
      <Stack.Screen name={SCREENS.NEW_COMPLAINT} component={NewComplaintScreen} />
      <Stack.Screen name={SCREENS.EDIT_LEAD} component={LeadFormScreen} />
      <Stack.Screen name={SCREENS.CONVERT_LEAD} component={ConvertLeadScreen} />
      <Stack.Screen name={SCREENS.ASSIGN_VISIT} component={AssignVisitScreen} />
      {/* Team & HR (2026-12-11, app parity B5): opened from the Team tab. */}
      <Stack.Screen name={SCREENS.MONTH_SHEET} component={MonthSheetScreen} />
      <Stack.Screen name={SCREENS.USERS} component={UsersScreen} />
      <Stack.Screen name={SCREENS.USER_DETAIL} component={UserDetailScreen} />
      <Stack.Screen name={SCREENS.ADD_USER} component={AddUserScreen} />
      <Stack.Screen name={SCREENS.MY_TEAM} component={MyTeamScreen} />
    </Stack.Navigator>
  );
}

export default ManagerNavigator;
