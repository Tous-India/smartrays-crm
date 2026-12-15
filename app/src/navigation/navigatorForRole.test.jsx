import SetPasswordScreen from "../modules/auth/screens/SetPasswordScreen";
import { navigatorForRole, screensForUser } from "./RootNavigator";
import ManagerNavigator from "./ManagerNavigator";
import EmployeeNavigator from "./EmployeeNavigator";
import UnsupportedRoleScreen from "../modules/auth/screens/UnsupportedRoleScreen";

jest.mock("react-native-bootsplash", () => ({ hide: jest.fn(() => Promise.resolve()) }));

/**
 * Admin signs in to the app (2026-10-23): everyone live on the Team map, the
 * full complaints list and assigning. Same tabs as a manager — the server
 * already lets an admin see everyone. Sales associates (2026-10-23) get the
 * employee screens — they check in, are tracked and take leave the same way.
 * Customers still use the web.
 */
test("employee, sales associate, manager and admin each get a navigator; customers get the 'use the web' screen", () => {
  expect(navigatorForRole("employee").type).toBe(EmployeeNavigator);
  expect(navigatorForRole("manager").type).toBe(ManagerNavigator);
  expect(navigatorForRole("admin").type).toBe(ManagerNavigator);
  expect(navigatorForRole("sales_associate").type).toBe(EmployeeNavigator);
  expect(navigatorForRole("customer").type).toBe(UnsupportedRoleScreen);
});

// Owner, Part 3 (2026-12-11): the accountant checks in, takes leave and reads
// payslips like field staff; the money screens open from Me by permission.
test("the accountant gets the employee navigator; an unknown role still gets the web screen", () => {
  expect(navigatorForRole("accountant").type).toBe(EmployeeNavigator);
  expect(navigatorForRole("someone_new").type).toBe(UnsupportedRoleScreen);
  expect(navigatorForRole(undefined).type).toBe(UnsupportedRoleScreen);
});

test("every role sets its own password first when the office gave it one", () => {
  expect(screensForUser({ role: "employee", mustChangePassword: true }).type).toBe(SetPasswordScreen);
  expect(screensForUser({ role: "admin", mustChangePassword: true }).type).toBe(SetPasswordScreen);
  expect(screensForUser({ role: "employee", mustChangePassword: false }).type).toBe(EmployeeNavigator);
  expect(screensForUser({ role: "manager" }).type).toBe(ManagerNavigator);
});
