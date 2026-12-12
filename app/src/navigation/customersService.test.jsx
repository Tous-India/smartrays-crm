import { cleanup, fireEvent, render, waitFor } from "@testing-library/react-native";
import EmployeeNavigator from "./EmployeeNavigator";
import ManagerNavigator from "./ManagerNavigator";
import ServicesScreen from "../modules/services/screens/ServicesScreen";
import FieldMeScreen from "../modules/field/screens/FieldMeScreen";
import MyWorkScreen from "../modules/field/screens/MyWorkScreen";
import FieldJobScreen from "../modules/field/screens/FieldJobScreen";
import { listServices } from "../modules/services/api/serviceApi";
import { listComplaints } from "../modules/complaints/api/complaintApi";
import { listNotifications } from "../modules/notifications/api/notificationApi";
import useSessionStore from "../store/sessionStore";

/**
 * App B3 (2026-12-11): customers, complaints, services and AMC can be reached
 * by everyone the web allows — in both apps. The role stacks register the
 * screens; Me (field app) and the Service tab (office app) open them, by the
 * same permissions as the web's menu; My Work's cards open the full screen.
 */
let mockPermissions = null;

jest.mock("../hooks/useMyPermissions", () => {
  const actual = jest.requireActual("../hooks/useMyPermissions");
  return { ...actual, __esModule: true, default: () => ({ permissions: mockPermissions }) };
});
// The stacks under test only list their screens: each Screen draws its name.
jest.mock("@react-navigation/native-stack", () => ({
  createNativeStackNavigator: () => ({
    Navigator: ({ children }) => children,
    Screen: ({ name }) => {
      const { Text } = require("react-native");
      return <Text testID={`screen-${name}`}>{name}</Text>;
    },
  }),
}));
jest.mock("../modules/setup/phoneSetup", () => ({ ...jest.requireActual("../modules/setup/phoneSetup"), useSetupDone: () => true }));
jest.mock("../modules/services/api/serviceApi", () => ({ listServices: jest.fn(), setServiceStatus: jest.fn() }));
jest.mock("../modules/complaints/api/complaintApi", () => ({ listComplaints: jest.fn(), changeComplaintStatus: jest.fn() }));
jest.mock("../modules/notifications/api/notificationApi", () => ({ listNotifications: jest.fn() }));
jest.mock("../api/apiClient", () => ({ __esModule: true, default: { get: jest.fn(() => Promise.resolve({ data: { data: [] } })) } }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useFocusEffect: jest.fn() }));
jest.mock("react-native-bootsplash", () => ({ hide: jest.fn(() => Promise.resolve()) }));

jest.setTimeout(30000);

const ok = (data) => Promise.resolve({ data: { data } });
const navigation = { navigate: jest.fn(), goBack: jest.fn() };

beforeEach(() => {
  jest.clearAllMocks();
  mockPermissions = null;
  useSessionStore.setState({ user: { _id: "u1", name: "Ravi", role: "employee" } });
  listServices.mockReturnValue(ok([]));
  listComplaints.mockReturnValue(ok([]));
  listNotifications.mockReturnValue(ok([]));
});

afterEach(async () => {
  await cleanup();
});

const B3_FIELD_SCREENS = [
  "Customers",
  "CustomerDetail",
  "CustomerEdit",
  "ContactForm",
  "AmcList",
  "AmcDetail",
  "AmcServiceDetail",
  "Services",
  "ServiceDetail",
  "Complaints",
  "ComplaintDetail",
  "AssignComplaint",
  "ComplaintPhoto",
  "NewComplaint",
];

test("the field app registers every customer, complaint, service and AMC screen", async () => {
  const screen = await render(<EmployeeNavigator />);
  B3_FIELD_SCREENS.forEach((name) => expect(screen.getByTestId(`screen-${name}`)).toBeTruthy());
});

test("the office app registers customer edit, contacts and AMC on the role stack", async () => {
  const screen = await render(<ManagerNavigator />);
  ["Customers", "CustomerDetail", "CustomerEdit", "ContactForm", "AmcList", "AmcDetail", "AmcServiceDetail", "NewComplaint"].forEach((name) =>
    expect(screen.getByTestId(`screen-${name}`)).toBeTruthy()
  );
});

describe("the Service tab opens complaints and AMC", () => {
  test("a complaint assigner with amc.view: Complaints and AMC", async () => {
    mockPermissions = { complaints: { assign: true }, amc: { view: true }, services: { view: true } };
    const screen = await render(<ServicesScreen navigation={navigation} />);
    expect(screen.getByText("Complaints")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("services-open-complaints"));
    expect(navigation.navigate).toHaveBeenCalledWith("Complaints");
    await fireEvent.press(screen.getByTestId("services-open-amc"));
    expect(navigation.navigate).toHaveBeenCalledWith("AmcList");
    expect(screen.queryByTestId("screen-back")).toBeNull();
  });

  test("anyone else: My complaints, no AMC; in the field stack it has a back arrow", async () => {
    mockPermissions = { services: { view: true } };
    const screen = await render(<ServicesScreen navigation={navigation} route={{ params: { withBack: true } }} />);
    expect(screen.getByText("My complaints")).toBeTruthy();
    expect(screen.queryByTestId("services-open-amc")).toBeNull();
    await fireEvent.press(screen.getByTestId("screen-back"));
    expect(navigation.goBack).toHaveBeenCalled();
  });
});

describe("field Work: the More work rows follow the web's menu (moved from Me, 2026-12-12)", () => {
  test("sales associate: customers, my complaints, my services, AMC", async () => {
    useSessionStore.setState({ user: { _id: "u2", name: "Meena", role: "sales_associate" } });
    mockPermissions = { customers: { view: true, edit: true }, amc: { view: true, edit: true }, services: { view: true }, expenses: { create: true } };
    const screen = await render(<MyWorkScreen navigation={navigation} route={{ params: { asTab: true } }} />);
    for (const [tile, target] of [
      ["customers", "Customers"],
      ["complaints", "Complaints"],
      ["services", "Services"],
      ["amc", "AmcList"],
    ]) {
      await fireEvent.press(screen.getByTestId(`me-tile-${tile}`));
      expect(navigation.navigate).toHaveBeenLastCalledWith(target);
    }
    expect(screen.getByText("My complaints")).toBeTruthy();
  });

  test("accountant: customers and complaints only", async () => {
    useSessionStore.setState({ user: { _id: "u3", name: "Asha", role: "accountant" } });
    mockPermissions = { customers: { view: true }, payments: { view: true } };
    const screen = await render(<MyWorkScreen navigation={navigation} route={{ params: { asTab: true } }} />);
    expect(screen.getByTestId("me-tile-customers")).toBeTruthy();
    expect(screen.getByTestId("me-tile-complaints")).toBeTruthy();
    expect(screen.queryByTestId("me-tile-amc")).toBeNull();
    expect(screen.queryByTestId("me-tile-services")).toBeNull();
  });

  test("a Service-department assigner sees Complaints (the full list) and New complaint", async () => {
    useSessionStore.setState({ user: { _id: "u4", name: "Kiran", role: "employee", department: "service" } });
    mockPermissions = { complaints: { assign: true, view_all: true }, services: { view: true } };
    const screen = await render(<MyWorkScreen navigation={navigation} route={{ params: { asTab: true } }} />);
    expect(screen.getByText("Complaints")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("me-tile-complaint"));
    expect(navigation.navigate).toHaveBeenLastCalledWith("NewComplaint");
  });

  test("until the permissions arrive: none of these tiles", async () => {
    const screen = await render(<MyWorkScreen navigation={navigation} route={{ params: { asTab: true } }} />);
    ["customers", "complaints", "services", "amc"].forEach((tile) => expect(screen.queryByTestId(`me-tile-${tile}`)).toBeNull());
  });
});

test("Job screen: a complaint or a service opens its full screen with Details", async () => {
  listComplaints.mockReturnValue(ok([{ _id: "c1", number: "C-7", status: "assigned", assignedTo: { _id: "u1" }, customerName: "Verma Villa", contactPhone: "98100 00001" }]));
  listServices.mockReturnValue(ok([{ _id: "s1", title: "Clean panels", assignedToId: "u1", status: "todo" }]));
  const screen = await render(<FieldJobScreen navigation={navigation} route={{ params: { jobKey: "complaint-c1" } }} />);

  await waitFor(() => expect(screen.getByTestId("job-details-complaint-c1")).toBeTruthy());
  await fireEvent.press(screen.getByTestId("job-details-complaint-c1"));
  expect(navigation.navigate).toHaveBeenLastCalledWith("ComplaintDetail", { ticketId: "c1" });
  const service = await render(<FieldJobScreen navigation={navigation} route={{ params: { jobKey: "service-s1" } }} />);
  await waitFor(() => expect(service.getByTestId("job-details-service-s1")).toBeTruthy());
  await fireEvent.press(service.getByTestId("job-details-service-s1"));
  expect(navigation.navigate).toHaveBeenLastCalledWith("ServiceDetail", { serviceId: "s1" });
});
