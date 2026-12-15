import fs from "fs";
import path from "path";
import { ROLES } from "../../constants/roles.constants";
import { SCREENS } from "../../constants/screens.constants";
import { rootRouteForNotification } from "./pushNavigation";

/**
 * Every push type the server can send opens a screen that exists for that
 * role (owner, 15 Dec 2026). Types read from the server's own list.
 */
const read = (file) => fs.readFileSync(path.join(__dirname, file), "utf8");
const TYPES = read("../../../../backend/src/modules/notification/notification.model.js")
  .match(/NOTIFICATION_TYPES = \[([\s\S]*?)\n\];/)[1]
  .match(/^\s*"([a-z_]+)"/gm)
  .map((line) => line.trim().replace(/"/g, ""));
const FIELD = read("../../navigation/EmployeeNavigator.jsx");
const OFFICE = read("../../navigation/ManagerNavigator.jsx");
const keyOf = (name) => Object.keys(SCREENS).find((key) => SCREENS[key] === name);

// The first two are about the person's own open shift: the shift card is on
// Home. Office tickets are a web-only screen; the app has none to open.
const HOME_ON_PURPOSE = ["shift_open_reminder", "tracking_off", "ticket_assigned"];

test.each(TYPES)("%s opens a real screen, for field staff and for the office", (type) => {
  const data = { type, id: "x1" };
  const field = rootRouteForNotification(data, ROLES.ACCOUNTANT);
  const office = rootRouteForNotification(data, ROLES.ADMIN);

  expect(FIELD).toContain(`SCREENS.${keyOf(field.name)}}`);
  if (office.name !== SCREENS.MAIN_TABS) expect(OFFICE).toContain(`SCREENS.${keyOf(office.name)}}`);
  if (!HOME_ON_PURPOSE.includes(type)) {
    expect(office.params?.screen).not.toBe(SCREENS.HOME);
    // Only an admin or a manager is told about someone else's location.
    if (type !== "staff_location_alert") expect(field.name).not.toBe(SCREENS.FIELD_HOME);
  }
});

test("a tap on the test push opens Home", () => {
  expect(rootRouteForNotification({ type: "test_notification" }, ROLES.EMPLOYEE).name).toBe(SCREENS.FIELD_HOME);
  expect(rootRouteForNotification({ type: "test_notification" }, ROLES.ADMIN)).toMatchObject({ params: { screen: SCREENS.HOME } });
});

test("every Android channel is high importance, and the server only names channels the app creates", () => {
  const kotlin = read("../../../android/app/src/main/java/com/smartrays/crm/push/NotificationChannels.kt");
  const specs = [...kotlin.matchAll(/Spec\("([a-z0-9_]+)".*IMPORTANCE_([A-Z]+)\)/g)];
  expect(specs.map((spec) => spec[2])).toEqual(specs.map(() => "HIGH"));

  const server = read("../../../../backend/src/services/push.service.js");
  const ids = specs.map((spec) => spec[1]);
  expect(ids).toEqual(expect.arrayContaining(["smartrays_work", "smartrays_reminders", ...[...server.matchAll(/"(smartrays_[a-z]+_v2)"/g)].map((m) => m[1])]));
  const fallback = JSON.parse(read("../../../firebase.json"))["react-native"].messaging_android_notification_channel_id;
  expect(ids).toContain(fallback);
});
