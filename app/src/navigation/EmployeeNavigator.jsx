import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { SCREENS } from "../constants/screens.constants";
import FieldHomeScreen from "../modules/field/screens/FieldHomeScreen";
import FieldCaptureScreen from "../modules/field/screens/FieldCaptureScreen";
import MyWorkScreen from "../modules/field/screens/MyWorkScreen";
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
import CustomerDetailScreen from "../modules/sales/screens/CustomerDetailScreen";
import SiteSurveyScreen from "../modules/survey/screens/SiteSurveyScreen";
import NewComplaintScreen from "../modules/complaints/screens/NewComplaintScreen";

const Stack = createNativeStackNavigator();

/**
 * The field staff's app (2026-12-08, owner's tap-only brief — employees and
 * sales associates): no tab bar. Home is four big tiles (FieldHomeScreen);
 * each opens a big-picture flow, and Back comes home.
 *
 *   Check In / Out  → FieldCaptureScreen (registered as SCREENS.CAPTURE, so the
 *                     tracking disclosure's "go on to check in" lands here too)
 *   My Work         → MyWorkScreen → JobPhotoScreen (Done)
 *   Leave           → FieldLeaveScreen
 *   Me              → FieldMeScreen → expense claim, hours, payslips, messages,
 *                     language, setup check
 *
 * First-time setup opens first on a phone where it was never finished.
 * Managers and admins keep the fuller app (ManagerNavigator).
 */
function EmployeeNavigator() {
  const setupDone = useSetupDone();

  if (setupDone === null) {
    return null;
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }} initialRouteName={setupDone ? SCREENS.FIELD_HOME : SCREENS.SETUP_WIZARD}>
      <Stack.Screen name={SCREENS.FIELD_HOME} component={FieldHomeScreen} />
      <Stack.Screen name={SCREENS.SETUP_WIZARD} component={SetupWizardScreen} initialParams={{ home: SCREENS.FIELD_HOME }} />
      <Stack.Screen name={SCREENS.CAPTURE} component={FieldCaptureScreen} />
      <Stack.Screen name={SCREENS.MY_WORK} component={MyWorkScreen} />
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
      <Stack.Screen name={SCREENS.CUSTOMER_DETAIL} component={CustomerDetailScreen} />
      {/* 2026-12-11: the site survey after a visit (My Work), and a new complaint (Service department, from Me). */}
      <Stack.Screen name={SCREENS.SITE_SURVEY} component={SiteSurveyScreen} />
      <Stack.Screen name={SCREENS.NEW_COMPLAINT} component={NewComplaintScreen} />
    </Stack.Navigator>
  );
}

export default EmployeeNavigator;
