import { render, waitFor } from "@testing-library/react-native";
import UsersScreen from "./screens/UsersScreen";
import UserDetailScreen from "./screens/UserDetailScreen";
import MeScreen from "../me/screens/MeScreen";
import { getUser, listUsers } from "./api/hrApi";
import { getMyTeam } from "../me/api/meApi";
import { DEPARTMENT_OPTIONS, departmentLabel, departmentLine } from "./hr.utils";
import useSessionStore from "../../store/sessionStore";
import { clearPermissionsCache } from "../../hooks/useMyPermissions";
import apiClient from "../../api/apiClient";

jest.mock("./api/hrApi", () => ({
  listUsers: jest.fn(),
  getUser: jest.fn(),
  createUser: jest.fn(),
  updateUser: jest.fn(),
  resendWelcomeEmail: jest.fn(),
  resetDevice: jest.fn(),
  deactivateUser: jest.fn(),
  reactivateUser: jest.fn(),
  getMyTeam: jest.fn(),
}));
jest.mock("../me/api/meApi", () => {
  const actual = jest.requireActual("../me/api/meApi");
  return { ...actual, getMyTeam: jest.fn(), listMyPayroll: jest.fn(), openPayslip: jest.fn() };
});
jest.mock("../../hooks/useUserDirectory", () => () => ({ users: [], nameById: new Map([["m1", "Manoj Manager"]]) }));
jest.mock("@react-navigation/native", () => ({ useFocusEffect: jest.fn() }));

/**
 * Owner, 2026-12-14 (client issues B and C) on the phone: the designation
 * (job title) shows in People, on a person and on Me; departments are the
 * shared five, "service" reading "Services".
 */
const navigation = { goBack: jest.fn(), navigate: jest.fn(), replace: jest.fn() };
const ok = (data) => Promise.resolve({ data: { data } });

function signedInAs(user, permissions = {}) {
  clearPermissionsCache();
  useSessionStore.getState().setSignedIn(user);
  apiClient.defaults.adapter = async (config) => ({ status: 200, statusText: "200", headers: {}, config, data: { data: { role: user.role, permissions } } });
}

beforeEach(() => {
  jest.clearAllMocks();
  signedInAs({ _id: "admin-1", name: "Asha Admin", role: "admin" });
});

describe("departments — one shared list", () => {
  test("exactly Sales, Projects, Services, Finance, Accounts; 'service' keeps its value", () => {
    expect(DEPARTMENT_OPTIONS.map((option) => option.value)).toEqual(["sales", "projects", "service", "finance", "accounts"]);
    expect(departmentLabel("service")).toBe("Services");
    expect(departmentLabel("finance")).toBe("Finance");
  });

  test("a department the admin added on the web never shows its stored value; none shows nothing", () => {
    expect(departmentLabel("human_resources")).toBe("Human resources");
    expect(departmentLabel(null)).toBe("");
    expect(departmentLine({ department: "service", workType: "office" })).toBe("Services · Office");
  });
});

describe("designation on screen", () => {
  test("People: the row says role · designation · department · work type", async () => {
    listUsers.mockImplementation(() =>
      ok([
        { _id: "e1", name: "Deepak Yadav", role: "sales_associate", designation: "Executive - Sales", department: "sales", workType: "field", isActive: true },
        { _id: "e2", name: "Ritu Chauhan", role: "manager", department: "service", workType: "office", isActive: true },
      ])
    );
    const screen = await render(<UsersScreen navigation={navigation} />);

    await waitFor(() => expect(screen.getByTestId("users-row-e1")).toBeTruthy());
    expect(screen.getByText(/Executive - Sales · Sales · Field/)).toBeTruthy();
    // No designation yet (an existing user): nothing extra, no stray separator.
    expect(screen.getByText(/· Services · Office$/)).toBeTruthy();
    expect(screen.queryByText(/· · /)).toBeNull();
  });

  test("a person: designation and department", async () => {
    getUser.mockImplementation(() =>
      ok({ _id: "e1", name: "Deepak Yadav", email: "deepak@x.in", role: "employee", designation: "Sr. Executive - Service", department: "service", workType: "field", isActive: true })
    );
    const screen = await render(<UserDetailScreen navigation={navigation} route={{ params: { userId: "e1", name: "Deepak Yadav" } }} />);

    await waitFor(() => expect(screen.getByTestId("user-detail-designation")).toBeTruthy());
    expect(screen.getByText("Sr. Executive - Service")).toBeTruthy();
    expect(screen.getByText("Services")).toBeTruthy();
  });

  test("Me: the profile card shows the designation; none set shows no row", async () => {
    getMyTeam.mockReturnValue(ok({ name: "Field Ops", head: { _id: "m1", name: "Testing Manager" }, members: [] }));
    signedInAs({ _id: "u1", name: "Neha", email: "n@x.in", role: "employee", designation: "Executive - Projects" });
    const screen = await render(<MeScreen navigation={navigation} />);

    expect(screen.getByTestId("me-designation").props.children).toBe("Executive - Projects");

    signedInAs({ _id: "u2", name: "Old Timer", email: "o@x.in", role: "employee" });
    const second = await render(<MeScreen navigation={navigation} />);
    expect(second.queryByTestId("me-designation")).toBeNull();
  });
});
