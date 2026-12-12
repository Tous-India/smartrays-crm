import { fireEvent, render, waitFor } from "@testing-library/react-native";
import ProjectsScreen from "./screens/ProjectsScreen";
import ProjectDetailScreen from "./screens/ProjectDetailScreen";
import FieldMeScreen from "../field/screens/FieldMeScreen";
import { canSeeProjects } from "./projects.utils";
import { getProject, listProjects } from "./api/moneyApi";
import { visibleShortcuts } from "../home/components/WorkShortcuts";
import { fieldRouteForNotification, rootRouteForNotification } from "../push/pushNavigation";
import { clearPermissionsCache } from "../../hooks/useMyPermissions";
import apiClient from "../../api/apiClient";

jest.mock("./api/moneyApi", () => ({ listProjects: jest.fn(), getProject: jest.fn() }));
jest.mock("../notifications/api/notificationApi", () => ({ listNotifications: jest.fn(() => Promise.resolve({ data: { data: [] } })) }));
jest.mock("@react-navigation/native", () => ({ useFocusEffect: jest.fn() }));

/**
 * Project money in the app (2026-12-11, owner Part 3): read only, for whoever
 * handles money (payments.view) or creates projects (projects.create).
 */
const navigation = { goBack: jest.fn(), navigate: jest.fn() };

function signedInAs(role, permissions = {}) {
  clearPermissionsCache();
  apiClient.defaults.adapter = async (config) => ({ status: 200, statusText: "200", headers: {}, config, data: { data: { role, permissions } } });
}

const PROJECT = {
  _id: "p1",
  name: "Sharma rooftop",
  status: "active",
  site: "Sector 12, Noida",
  systemSizeKw: 5,
  customerId: { _id: "k1", companyName: "Sharma Residence" },
  projectManagerId: { name: "Deepak" },
  salesPersonId: { name: "Ritu" },
  money: { total: 300000, received: 180000, pending: 120000, expenses: 40000, profit: 140000, overdue: true, dueDate: "2026-12-01T00:00:00.000Z" },
};

beforeEach(() => jest.clearAllMocks());

test("who sees projects: payments.view or projects.create (with projects.view)", () => {
  expect(canSeeProjects({ projects: { view: true }, payments: { view: true } })).toBe(true);
  expect(canSeeProjects({ projects: { view: true, create: true } })).toBe(true);
  expect(canSeeProjects({ projects: { view: true } })).toBe(false);
  expect(canSeeProjects(null)).toBe(false);
  // Services and Team are always there (2026-12-12: rows of the office Work tab).
  expect(visibleShortcuts({ projects: { view: true, create: true } }).map((s) => s.key)).toEqual(["services", "projects", "team"]);
});

test("the list: ongoing by default, a card per project with its money; Completed asks the server again", async () => {
  listProjects.mockResolvedValue({ data: { data: [PROJECT] } });
  const screen = await render(<ProjectsScreen navigation={navigation} />);

  await waitFor(() => expect(screen.getByText("Sharma rooftop")).toBeTruthy());
  expect(listProjects).toHaveBeenCalledWith({ status: "ongoing" });
  expect(screen.getByText("Sharma Residence")).toBeTruthy();
  expect(screen.getByText("Sector 12, Noida · 5 kW")).toBeTruthy();
  expect(screen.getByText("PM: Deepak · Sales: Ritu")).toBeTruthy();
  expect(screen.getByText("₹3,00,000")).toBeTruthy();
  expect(screen.getByText("₹1,20,000")).toBeTruthy();
  expect(screen.getByText("₹1,40,000")).toBeTruthy();
  expect(screen.getByTestId("project-overdue-p1")).toBeTruthy();
  expect(screen.queryByText(/Record|Add receipt/)).toBeNull();

  await fireEvent.press(screen.getByTestId("project-card-p1"));
  expect(navigation.navigate).toHaveBeenCalledWith("ProjectDetail", { projectId: "p1" });

  listProjects.mockResolvedValue({ data: { data: [] } });
  await fireEvent.press(screen.getByTestId("projects-filter-completed"));
  await waitFor(() => expect(listProjects).toHaveBeenLastCalledWith({ status: "completed" }));
  expect(await screen.findByText("No completed projects.")).toBeTruthy();
  // Two loads and a filter change: give a busy shared machine room.
}, 20000);

test("the detail: GST lines in the app's words, receipts and expenses; no entry buttons without the grants", async () => {
  signedInAs("manager", { projects: { view: true } });
  getProject.mockResolvedValue({
    data: {
      data: {
        ...PROJECT,
        money: {
          ...PROJECT.money,
          base: 271000,
          lines: [
            { label: "70% at 5%", base: 189700, rate: 5, tax: 9485 },
            { label: "30% at 18%", base: 81300, rate: 18, tax: 14634 },
          ],
        },
        receipts: [{ _id: "r1", amount: 180000, date: "2026-11-10T00:00:00.000Z", paymentMode: "upi", notes: "Advance" }],
        expenses: [{ _id: "e1", amount: 40000, date: "2026-11-12T00:00:00.000Z", category: "material", paidTo: "Solar Mart" }],
      },
    },
  });
  const screen = await render(<ProjectDetailScreen navigation={navigation} route={{ params: { projectId: "p1" } }} />);

  await waitFor(() => expect(screen.getByTestId("project-gst")).toBeTruthy());
  expect(getProject).toHaveBeenCalledWith("p1");
  expect(screen.getByText("GST 5% on ₹1,89,700")).toBeTruthy();
  expect(screen.getByText("GST 18% on ₹81,300")).toBeTruthy();
  expect(screen.getByText("₹2,71,000")).toBeTruthy();
  expect(screen.getByText("Received (1)")).toBeTruthy();
  expect(screen.getByText("Advance", { exact: false })).toBeTruthy();
  expect(screen.getByText("Expenses (1)")).toBeTruthy();
  expect(screen.getByText("Solar Mart")).toBeTruthy();
  expect(screen.queryByTestId("project-record-receipt")).toBeNull();
  expect(screen.queryByTestId("project-add-expense")).toBeNull();
  expect(screen.queryByTestId("project-edit-in-crm")).toBeNull();
});

test("the accountant's Me: Projects, Payments, office Expenses and Money In vs Out, by permission", async () => {
  signedInAs("accountant", {
    projects: { view: true, create: true, edit: true },
    payments: { view: true, create: true },
    expenses: { view: true, create: true, view_all: true },
    payroll: { view: true, run: true },
  });
  const screen = await render(<FieldMeScreen navigation={navigation} />);

  await waitFor(() => expect(screen.getByTestId("me-tile-projects")).toBeTruthy());
  expect(screen.getByTestId("me-tile-payments")).toBeTruthy();
  expect(screen.getByTestId("me-tile-office-expenses")).toBeTruthy();
  expect(screen.getByTestId("me-tile-money")).toBeTruthy();
  expect(screen.getByTestId("me-tile-payslips")).toBeTruthy();
  await fireEvent.press(screen.getByTestId("me-tile-projects"));
  expect(navigation.navigate).toHaveBeenCalledWith("Projects");
});

test("a field employee's Me has no money tiles", async () => {
  signedInAs("employee", { expenses: { view: true, create: true }, payroll: { view: true }, projects: { view: true } });
  const screen = await render(<FieldMeScreen navigation={navigation} />);

  await waitFor(() => expect(screen.getByTestId("me-tile-claim")).toBeTruthy());
  expect(screen.queryByTestId("me-tile-projects")).toBeNull();
  expect(screen.queryByTestId("me-tile-payments")).toBeNull();
  expect(screen.queryByTestId("me-tile-money")).toBeNull();
});

test("a payment-due notification opens the project, for the accountant and for a manager", () => {
  expect(rootRouteForNotification({ type: "project_payment_due", id: "p1" }, "accountant")).toEqual({ name: "ProjectDetail", params: { projectId: "p1" } });
  expect(rootRouteForNotification({ type: "project_payment_due", id: "p1" }, "manager")).toEqual({ name: "ProjectDetail", params: { projectId: "p1" } });
  expect(fieldRouteForNotification({ type: "leave_approved" })).toEqual({ name: "FieldLeave" });
  expect(rootRouteForNotification({ type: "leave_approved" }, "accountant")).toEqual({ name: "FieldLeave" });
});
