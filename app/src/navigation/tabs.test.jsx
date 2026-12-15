import { cleanup, fireEvent, render, waitFor } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import MainTabs from "./MainTabs";
import { FieldTabs } from "./EmployeeNavigator";
import { MAX_TABS, TAB_KEYS, fieldTabKeys, fieldWorkExtras, hubItems, managerTabKeys } from "./tabs.config";
import { permissionsFor } from "../hooks/useMyPermissions";
import { listNotifications } from "../modules/notifications/api/notificationApi";
import { useUnreadStore } from "../modules/notifications/unreadStore";
import useSessionStore from "../store/sessionStore";

/**
 * Bottom tabs (2026-12-12, app redesign v2: Home · Work · Leave · Messages · Me for every role). The screens themselves are
 * replaced by stubs — this is about which tabs show, the logo header and
 * the bell's count on every tab.
 */
let mockPermissions = null;
let mockPermissionsError = null;

jest.mock("../hooks/useMyPermissions", () => {
  const actual = jest.requireActual("../hooks/useMyPermissions");
  return { ...actual, __esModule: true, default: () => ({ permissions: mockPermissions, error: mockPermissionsError }) };
});
jest.mock("../modules/notifications/api/notificationApi", () => ({ listNotifications: jest.fn() }));
jest.mock("react-native-bootsplash", () => ({ hide: jest.fn(() => Promise.resolve()) }));

// A function declaration, so the hoisted jest.mock factories below can call it.
function mockStub(name) {
  return function Stub() {
    const { Text } = require("react-native");
    return <Text>{name}</Text>;
  };
}

jest.mock("../modules/home/screens/HomeScreen", () => mockStub("office-home"));
jest.mock("../modules/services/screens/ServicesScreen", () => mockStub("services"));
jest.mock("../modules/team/screens/TeamScreen", () => mockStub("team"));
jest.mock("../modules/leave/screens/LeaveScreen", () => mockStub("leave"));
jest.mock("../modules/office/screens/LeaveApprovalsScreen", () => mockStub("leave-approvals"));
jest.mock("../modules/me/screens/MeScreen", () => mockStub("me"));
jest.mock("../modules/home/screens/HubScreen", () => mockStub("hub"));
jest.mock("../modules/field/screens/FieldHomeScreen", () => mockStub("field-home"));
jest.mock("../modules/field/screens/FieldLeaveScreen", () => mockStub("field-leave"));
jest.mock("../modules/field/screens/FieldMeScreen", () => mockStub("field-me"));
jest.mock("../modules/field/screens/MyWorkScreen", () => mockStub("my-work"));
jest.mock("../modules/sales/screens/LeadsScreen", () => mockStub("leads"));
jest.mock("../modules/notifications/screens/NotificationsScreen", () => mockStub("messages"));

const ADMIN = permissionsFor({ role: "admin" });
// A default manager: leads and customers, the team's locations, the team's
// expense claims (so a Money tab with just "Expenses") — no payments.
const MANAGER = { leads: { view: true }, customers: { view: true }, location: { view_team: true }, expenses: { view_team: true } };
// A manager with no money grants at all.
const MANAGER_NO_MONEY = { leads: { view: true }, customers: { view: true }, location: { view_team: true } };

beforeEach(() => {
  jest.clearAllMocks();
  mockPermissionsError = null;
  useUnreadStore.setState({ unread: 0 });
  listNotifications.mockResolvedValue({ data: { data: [{ _id: "n1", isRead: false }, { _id: "n2", isRead: false }, { _id: "n3", isRead: true }] } });
});

afterEach(async () => {
  await cleanup();
});

async function renderTabs(element) {
  const screen = await render(<NavigationContainer>{element}</NavigationContainer>);
  await waitFor(() => expect(screen.getByTestId("notification-bell-count")).toBeTruthy());
  return screen;
}

describe("which tabs each role gets", () => {
  // 2026-12-12 (app redesign v2, owner's spec): the same five for everyone.
  test("every role: Home · Work · Leave · Messages · Me", () => {
    expect(TAB_KEYS).toEqual(["home", "work", "leave", "messages", "me"]);
    expect(TAB_KEYS.length).toBeLessThanOrEqual(MAX_TABS);
    expect(managerTabKeys(ADMIN)).toEqual(TAB_KEYS);
    expect(managerTabKeys(null)).toEqual(TAB_KEYS);
    ["employee", "sales_associate", "accountant"].forEach((role) => expect(fieldTabKeys(role, {})).toEqual(TAB_KEYS));
  });

  test("the office Work tab lists every work screen the person may open, the team included", () => {
    expect(hubItems("work", ADMIN).map((item) => item.key)).toEqual(["services", "complaints", "amc", "visits", "leads", "customers", "payments", "expenses", "money", "projects", "payroll", "team", "attendance", "leave", "reports"]);
    expect(hubItems("work", MANAGER_NO_MONEY).map((item) => item.key)).toEqual(["services", "leads", "customers", "team", "reports"]);
  });

  test("field Work's extra rows: a sales associate's leads, an accountant's money", () => {
    expect(fieldWorkExtras("employee", ADMIN)).toEqual([]);
    expect(fieldWorkExtras("sales_associate", { leads: { view: true } }).map((item) => item.key)).toEqual(["leads"]);
    expect(fieldWorkExtras("sales_associate", {})).toEqual([]);
    expect(fieldWorkExtras("accountant", { payments: { view: true }, expenses: { view_all: true } }).map((item) => item.key)).toEqual(["payments", "expenses", "money"]);
  });

  test("the hub lists follow permissions — payroll only for whoever runs it", () => {
    expect(hubItems("money", ADMIN).map((item) => item.key)).toEqual(["payments", "expenses", "money", "projects", "payroll"]);
    expect(hubItems("fieldMoney", ADMIN).map((item) => item.key)).toEqual(["payments", "expenses", "money", "projects", "payroll"]);
    expect(hubItems("money", MANAGER).map((item) => item.key)).toEqual(["expenses"]);
    expect(hubItems("sales", MANAGER).map((item) => item.key)).toEqual(["leads", "customers"]);
  });
});

// 2026-12-11 (emulator): the tab SET must not change once drawn — a late
// Money tab crashed react-native-screens, and rebuilding the bar would drop a
// screen a tapped notification had just opened. So: wait for the permissions.
describe("the tab bar waits for the permissions", () => {
  test.each([
    ["office", () => <MainTabs />],
    ["field", () => <FieldTabs />],
  ])("%s tabs: a short loading screen until they arrive, never a tab bar that changes later", async (_kind, make) => {
    mockPermissions = null;
    useSessionStore.setState({ user: { _id: "u1", role: "accountant" } });
    const screen = await render(<NavigationContainer>{make()}</NavigationContainer>);
    expect(screen.getByTestId("tabs-loading")).toBeTruthy();
    expect(screen.queryByTestId("tab-home")).toBeNull();
  });

  test("if the permissions cannot be loaded, the tabs still show (with what is always allowed)", async () => {
    mockPermissions = null;
    mockPermissionsError = new Error("offline");
    useSessionStore.setState({ user: { _id: "u1", role: "employee" } });
    const screen = await renderTabs(<FieldTabs />);
    expect(screen.getByTestId("tab-home")).toBeTruthy();
    expect(screen.queryByTestId("tabs-loading")).toBeNull();
  });
});

const FIVE = ["tab-home", "tab-work", "tab-leave", "tab-messages", "tab-me"];

describe("the tab bar on screen", () => {
  test("admin: the five tabs, the logo header with the bell's unread count; the bell opens Messages", async () => {
    mockPermissions = ADMIN;
    const screen = await renderTabs(<MainTabs />);

    FIVE.forEach((id) => expect(screen.getByTestId(id)).toBeTruthy());
    ["tab-sales", "tab-services", "tab-money", "tab-team"].forEach((id) => expect(screen.queryByTestId(id)).toBeNull());
    expect(screen.getByTestId("app-header")).toBeTruthy();
    expect(screen.queryByTestId("app-header-me")).toBeNull();
    expect(screen.getByTestId("notification-bell-count").props.children).toBe("2");
    expect(screen.getByText("office-home")).toBeTruthy();

    await fireEvent.press(screen.getByTestId("notification-bell"));
    await waitFor(() => expect(screen.getByText("messages")).toBeTruthy());
  }, 20000);

  test("office Work opens on its list of work screens", async () => {
    mockPermissions = MANAGER_NO_MONEY;
    const screen = await renderTabs(<MainTabs />);

    await fireEvent.press(screen.getByTestId("tab-work"));
    await waitFor(() => expect(screen.getByText("hub")).toBeTruthy());
  }, 20000);

  test.each([["employee"], ["sales_associate"], ["accountant"]])("%s: the same five tabs, Home first", async (role) => {
    mockPermissions = { leads: { view: true }, payments: { view: true } };
    useSessionStore.setState({ user: { _id: "f1", role } });
    const screen = await renderTabs(<FieldTabs />);

    FIVE.forEach((id) => expect(screen.getByTestId(id)).toBeTruthy());
    ["tab-leads", "tab-money"].forEach((id) => expect(screen.queryByTestId(id)).toBeNull());
    expect(screen.getByText("field-home")).toBeTruthy();
  }, 20000);
});

// App audit, 2026-12-15: an admin takes no leave of their own (the server
// refuses it), but the tab offered a balance and "Apply for leave".
test("the Leave tab: an admin gets the requests to answer, a manager their own leave", async () => {
  mockPermissions = ADMIN;
  useSessionStore.setState({ user: { _id: "a1", role: "admin" } });
  const admin = await renderTabs(<MainTabs />);
  await fireEvent.press(admin.getByTestId("tab-leave"));
  await waitFor(() => expect(admin.getByText("leave-approvals")).toBeTruthy());
  await admin.unmount();

  mockPermissions = MANAGER;
  useSessionStore.setState({ user: { _id: "m1", role: "manager" } });
  const manager = await renderTabs(<MainTabs />);
  await fireEvent.press(manager.getByTestId("tab-leave"));
  await waitFor(() => expect(manager.getByText("leave")).toBeTruthy());
});
