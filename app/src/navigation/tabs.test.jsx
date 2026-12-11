import { cleanup, fireEvent, render, waitFor } from "@testing-library/react-native";
import { NavigationContainer } from "@react-navigation/native";
import MainTabs from "./MainTabs";
import { FieldTabs } from "./EmployeeNavigator";
import { fieldTabKeys, hubItems, managerTabKeys } from "./tabs.config";
import { permissionsFor } from "../hooks/useMyPermissions";
import { listNotifications } from "../modules/notifications/api/notificationApi";
import { useUnreadStore } from "../modules/notifications/unreadStore";
import useSessionStore from "../store/sessionStore";

/**
 * Bottom tabs per role (2026-12-11, redesign B1). The screens themselves are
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
jest.mock("../modules/me/screens/MeScreen", () => mockStub("me"));
jest.mock("../modules/home/screens/HubScreen", () => mockStub("hub"));
jest.mock("../modules/field/screens/FieldHomeScreen", () => mockStub("field-home"));
jest.mock("../modules/field/screens/FieldLeaveScreen", () => mockStub("field-leave"));
jest.mock("../modules/field/screens/FieldMeScreen", () => mockStub("field-me"));
jest.mock("../modules/field/screens/MyWorkScreen", () => mockStub("my-work"));
jest.mock("../modules/sales/screens/LeadsScreen", () => mockStub("leads"));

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
  test("admin: Home · Sales · Service · Money · Team; Me is behind the header's person button", () => {
    expect(managerTabKeys(ADMIN)).toEqual(["home", "sales", "service", "money", "team"]);
  });

  test("a default manager's Money tab holds only the team's expense claims", () => {
    expect(managerTabKeys(MANAGER)).toEqual(["home", "sales", "service", "money", "team"]);
    expect(hubItems("money", MANAGER).map((item) => item.key)).toEqual(["expenses"]);
  });

  test("a manager with no money grants has no Money tab, so Me gets the fifth place", () => {
    expect(managerTabKeys(MANAGER_NO_MONEY)).toEqual(["home", "sales", "service", "team", "me"]);
  });

  test("until the permissions arrive, only the tabs everyone has", () => {
    expect(managerTabKeys(null)).toEqual(["home", "service", "team", "me"]);
  });

  test("field: employee Home · Leave · Me; sales associate Home · Leads · My Work · Me; accountant Home · Money · Me", () => {
    expect(fieldTabKeys("employee", {})).toEqual(["home", "leave", "me"]);
    expect(fieldTabKeys("sales_associate", { leads: { view: true } })).toEqual(["home", "leads", "work", "me"]);
    expect(fieldTabKeys("sales_associate", {})).toEqual(["home", "work", "me"]);
    expect(fieldTabKeys("accountant", { payments: { view: true } })).toEqual(["home", "money", "me"]);
    expect(fieldTabKeys("accountant", {})).toEqual(["home", "me"]);
  });

  test("the hub lists follow permissions — payroll only for whoever runs it", () => {
    expect(hubItems("money", ADMIN).map((item) => item.key)).toEqual(["payments", "expenses", "money", "projects", "payroll"]);
    // 2026-12-11 (app parity B4): payroll is registered in the field app too (the accountant).
    expect(hubItems("fieldMoney", ADMIN).map((item) => item.key)).toEqual(["payments", "expenses", "money", "projects", "payroll"]);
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

describe("the tab bar on screen", () => {
  test("admin: five tabs, no Me tab, the logo header with the bell's unread count and a person button", async () => {
    mockPermissions = ADMIN;
    const screen = await renderTabs(<MainTabs />);

    ["tab-home", "tab-sales", "tab-services", "tab-money", "tab-team"].forEach((id) => expect(screen.getByTestId(id)).toBeTruthy());
    expect(screen.queryByTestId("tab-me")).toBeNull();
    expect(screen.queryByTestId("tab-leave")).toBeNull();
    expect(screen.getByTestId("app-header")).toBeTruthy();
    expect(screen.getByTestId("app-header-me")).toBeTruthy();
    expect(screen.getByTestId("notification-bell-count").props.children).toBe("2");
    expect(screen.getByText("office-home")).toBeTruthy();

    // The person button opens Me (a tab that is registered but not drawn).
    await fireEvent.press(screen.getByTestId("app-header-me"));
    await waitFor(() => expect(screen.getByText("me")).toBeTruthy());
  }, 20000);

  test("manager without money: Me is a tab, no Money tab, no person button", async () => {
    mockPermissions = MANAGER_NO_MONEY;
    const screen = await renderTabs(<MainTabs />);

    expect(screen.getByTestId("tab-me")).toBeTruthy();
    expect(screen.queryByTestId("tab-money")).toBeNull();
    expect(screen.queryByTestId("app-header-me")).toBeNull();
  }, 20000);

  test("employee: Home · Leave · Me, the tap-only Home first, the bell on top", async () => {
    mockPermissions = {};
    useSessionStore.setState({ user: { _id: "e1", role: "employee" } });
    const screen = await renderTabs(<FieldTabs />);

    ["tab-home", "tab-leave", "tab-me"].forEach((id) => expect(screen.getByTestId(id)).toBeTruthy());
    expect(screen.queryByTestId("tab-leads")).toBeNull();
    expect(screen.getByText("field-home")).toBeTruthy();
  }, 20000);

  test("sales associate: Home · Leads · My Work · Me", async () => {
    mockPermissions = { leads: { view: true } };
    useSessionStore.setState({ user: { _id: "s1", role: "sales_associate" } });
    const screen = await renderTabs(<FieldTabs />);

    ["tab-home", "tab-leads", "tab-work", "tab-me"].forEach((id) => expect(screen.getByTestId(id)).toBeTruthy());
    expect(screen.queryByTestId("tab-leave")).toBeNull();
  }, 20000);

  test("accountant: Home · Money · Me", async () => {
    mockPermissions = { payments: { view: true }, expenses: { view_all: true } };
    useSessionStore.setState({ user: { _id: "c1", role: "accountant" } });
    const screen = await renderTabs(<FieldTabs />);

    ["tab-home", "tab-money", "tab-me"].forEach((id) => expect(screen.getByTestId(id)).toBeTruthy());
    expect(screen.queryByTestId("tab-leave")).toBeNull();
  }, 20000);
});
