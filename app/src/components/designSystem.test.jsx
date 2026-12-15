import { StyleSheet } from "react-native";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react-native";
import Button from "./Button";
import QuickActionGrid from "./QuickAction";
import PrimaryButton from "./PrimaryButton";
import ListItem from "./ListItem";
import KpiCard from "./KpiCard";
import EmptyState from "./EmptyState";
import ErrorState from "./ErrorState";
import ListState from "./ListState";
import Tag from "./Tag";
import StatusPill from "./StatusPill";
import AppHeader from "./AppHeader";
import { layout } from "../theme";
import { listNotifications } from "../modules/notifications/api/notificationApi";
import { refreshUnread, useUnreadStore } from "../modules/notifications/unreadStore";
import useSessionStore from "../store/sessionStore";

jest.mock("../modules/notifications/api/notificationApi", () => ({ listNotifications: jest.fn() }));

/**
 * The shared building blocks (2026-12-11, redesign B1): one Button in four
 * looks and never under 48dp, the list row, the KPI tile, empty / error
 * states, the header with the logo and the bell.
 */
afterEach(async () => {
  await cleanup();
});

function flatStyle(element) {
  const style = typeof element.props.style === "function" ? element.props.style({ pressed: false }) : element.props.style;
  return StyleSheet.flatten(style);
}

test("every button size is at least the 48dp tap minimum; PrimaryButton is the primary Button", async () => {
  const screen = await render(
    <>
      <Button title="A" testID="md" />
      <Button title="B" size="lg" variant="secondary" testID="lg" />
      <Button title="C" size="xl" variant="danger" testID="xl" />
      <PrimaryButton title="D" testID="primary" />
      <PrimaryButton title="E" size="large" testID="primary-large" />
    </>
  );

  ["md", "lg", "xl", "primary", "primary-large"].forEach((id) => {
    expect(flatStyle(screen.getByTestId(id)).minHeight).toBeGreaterThanOrEqual(layout.minTap);
  });
  expect(flatStyle(screen.getByTestId("primary")).minHeight).toBe(48);
  expect(flatStyle(screen.getByTestId("primary-large")).minHeight).toBe(52);
});

test("a loading button cannot be pressed twice", async () => {
  const onPress = jest.fn();
  const screen = await render(<Button title="Save" loading onPress={onPress} testID="save" />);
  await fireEvent.press(screen.getByTestId("save"));
  expect(onPress).not.toHaveBeenCalled();
  expect(screen.getByTestId("save").props.accessibilityState).toEqual({ disabled: true, busy: true });
});

test("a list row is one big tap target with a chevron; a KPI card shows its number, or a bar while loading", async () => {
  const onPress = jest.fn();
  const screen = await render(
    <>
      <ListItem icon="funnel" title="Leads" subtitle="Calls" onPress={onPress} testID="row" />
      <KpiCard icon="people" label="Staff" value="4 / 9" hint="1 need attention" hintTone="danger" testID="kpi" />
      <KpiCard icon="people" label="Staff" value="4 / 9" isLoading testID="kpi-loading" />
    </>
  );

  expect(flatStyle(screen.getByTestId("row")).minHeight).toBeGreaterThanOrEqual(layout.minTap);
  await fireEvent.press(screen.getByTestId("row"));
  expect(onPress).toHaveBeenCalled();
  expect(screen.getByTestId("kpi-value").props.children).toBe("4 / 9");
  expect(screen.getByText("1 need attention")).toBeTruthy();
  expect(screen.queryByTestId("kpi-loading-value")).toBeNull();
});

test("empty and error states: words, a picture, and a big Try again", async () => {
  const onRetry = jest.fn();
  const onAction = jest.fn();
  const screen = await render(
    <>
      <EmptyState text="No leads yet" actionTitle="Add lead" onAction={onAction} testID="empty" />
      <ErrorState message="Server is down" onRetry={onRetry} testID="error" />
    </>
  );

  expect(screen.getByText("No leads yet")).toBeTruthy();
  await fireEvent.press(screen.getByTestId("empty-action"));
  expect(onAction).toHaveBeenCalled();
  expect(screen.getByText("Server is down")).toBeTruthy();
  await fireEvent.press(screen.getByTestId("error-retry"));
  expect(onRetry).toHaveBeenCalled();
  expect(flatStyle(screen.getByTestId("error-retry")).minHeight).toBeGreaterThanOrEqual(layout.minTap);
});

test("ListState keeps its test IDs on the shared states", async () => {
  const onRetry = jest.fn();
  const screen = await render(<ListState error={{ message: "Nope" }} onRetry={onRetry} testID="things" />);
  expect(screen.getByTestId("things-error")).toBeTruthy();
  expect(screen.getByTestId("things-error-message")).toBeTruthy();
  await fireEvent.press(screen.getByTestId("things-retry"));
  expect(onRetry).toHaveBeenCalled();

  await screen.rerender(<ListState isEmpty emptyText="Nothing yet" testID="things" />);
  expect(screen.getByTestId("things-empty")).toBeTruthy();
  expect(screen.getByText("Nothing yet")).toBeTruthy();
});

test("Tag is the status pill under the web's name", () => {
  expect(Tag).toBe(StatusPill);
});

test("the header (56dp): the colour logo and the bell with the unread count — nothing else", async () => {
  const onBell = jest.fn();
  const screen = await render(<AppHeader unread={4} onBell={onBell} />);

  expect(screen.getByLabelText("Smartrays")).toBeTruthy();
  expect(layout.appHeader).toBe(56);
  expect(screen.getByTestId("notification-bell-count").props.children).toBe("4");
  await fireEvent.press(screen.getByTestId("notification-bell"));
  expect(onBell).toHaveBeenCalled();
  expect(screen.queryByTestId("app-header-me")).toBeNull();

  await screen.rerender(<AppHeader unread={0} onBell={onBell} />);
  expect(screen.queryByTestId("notification-bell-count")).toBeNull();
});

// 2026-12-12 (app redesign v2, owner's spec): one font (the web's Inter), five sizes.
test("type: the tokens use Inter in 12/14/16/20/24 only, and no screen sets another size or font", () => {
  const fs = require("fs");
  const path = require("path");
  const { typography, FONT_FAMILY, FONT_SIZES } = require("../theme");

  expect(FONT_FAMILY).toBe("Inter");
  expect(FONT_SIZES).toEqual([12, 14, 16, 20, 24]);
  Object.values(typography).forEach((token) => {
    expect(token.fontFamily).toBe("Inter");
    expect(FONT_SIZES).toContain(token.fontSize);
  });

  const root = path.join(__dirname, "..");
  const files = [];
  (function walk(dir) {
    fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.jsx?$/.test(entry.name) && !/\.test\./.test(entry.name)) files.push(full);
    });
  })(root);

  const problems = [];
  files.forEach((file) => {
    const text = fs.readFileSync(file, "utf8");
    for (const match of text.matchAll(/fontSize: (\d+)/g)) {
      const size = Number(match[1]);
      const before = text.slice(text.lastIndexOf("{", match.index), match.index);
      if (!FONT_SIZES.includes(size)) problems.push(`${path.relative(root, file)}: fontSize ${size}`);
      if (!/fontFamily|\.\.\.(typography|font)\b/.test(before)) problems.push(`${path.relative(root, file)}: fontSize ${size} without Inter`);
    }
    if (/textTransform: "uppercase"/.test(text)) problems.push(`${path.relative(root, file)}: all caps`);
  });
  expect(problems).toEqual([]);
});

test("the app's version is on Me", async () => {
  const AppVersionLine = require("../modules/me/components/AppVersionLine").default;
  const { APP_BUILD, APP_VERSION } = require("../constants/appVersion");
  const screen = await render(<AppVersionLine />);

  expect(screen.getByTestId("me-app-version")).toHaveTextContent(`Smartrays CRM · version ${APP_VERSION} (${APP_BUILD})`);
});

test("the unread count is shared, kept on a failed read, and forgotten when someone else signs in", async () => {
  useSessionStore.setState({ user: { _id: "u1" } });
  listNotifications.mockResolvedValueOnce({ data: { data: [{ isRead: false }, { isRead: true }, { isRead: false }] } });
  await refreshUnread();
  expect(useUnreadStore.getState().unread).toBe(2);

  listNotifications.mockRejectedValueOnce(new Error("offline"));
  await refreshUnread();
  expect(useUnreadStore.getState().unread).toBe(2);

  useSessionStore.setState({ user: { _id: "u2" } });
  await waitFor(() => expect(useUnreadStore.getState().unread).toBe(0));
});

// App audit, 2026-12-15: on a 360dp phone "Complaints" broke into "Complaint / s".
test("quick action labels: one word stays on one line and shrinks to fit; several words may take two", async () => {
  const screen = await render(<QuickActionGrid actions={[{ key: "a", icon: "alert-circle-outline", label: "Complaints", onPress: jest.fn() }, { key: "b", icon: "add", label: "New complaint", onPress: jest.fn() }]} />);
  expect(screen.getByText("Complaints").props).toMatchObject({ numberOfLines: 1, adjustsFontSizeToFit: true });
  expect(screen.getByText("New complaint").props.numberOfLines).toBe(2);
});
