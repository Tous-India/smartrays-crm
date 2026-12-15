import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import ListGroup from "../../../components/ListGroup";
import ListRow from "../../../components/ListRow";
import EmptyState from "../../../components/EmptyState";
import { GenericSkeletonRow } from "../../../components/Skeleton";
import useMyPermissions from "../../../hooks/useMyPermissions";
import { hubItems } from "../../../navigation/tabs.config";
import { openShortcut } from "../components/WorkShortcuts";
import { markT, t } from "../../../i18n";

/**
 * A tab that is a list of screens (2026-12-12, app redesign v2), like a
 * settings screen: rows with an icon, a title, a line under it and a
 * chevron, in white groups. The office Work tab (services, complaints, AMC,
 * sales, office), Money (payments, expenses, money in vs out, projects,
 * payroll) — only the screens this person may open, by the same
 * permissions as the web's sidebar.
 *
 * `route.params.hub` picks the list ("work", "sales", "money", "fieldMoney").
 */
const HUBS = {
  work: { title: markT("Work"), subtitle: markT("Services, complaints, sales and the office"), icon: "briefcase-outline" },
  sales: { title: markT("Sales"), subtitle: markT("Leads, customers and site visits"), icon: "funnel-outline" },
  money: { title: markT("Money"), subtitle: markT("Payments, expenses and project money"), icon: "wallet-outline" },
  fieldMoney: { title: markT("Money"), subtitle: markT("Payments, expenses and project money"), icon: "wallet-outline" },
};

const SECTIONS = [
  { key: "service", title: markT("Service") },
  { key: "sales", title: markT("Sales") },
  { key: "money", title: markT("Money") },
  { key: "office", title: markT("Office") },
];

const SUBTITLES = {
  services: markT("Jobs and cleaning visits, with their tasks"),
  complaints: markT("Customer complaints and who is on them"),
  amc: markT("Maintenance contracts and their visits"),
  leads: markT("Calls, follow-ups and new leads"),
  customers: markT("Customers, their AMC and payments"),
  visits: markT("Today's site visits and where staff are"),
  payments: markT("Money received from customers"),
  expenses: markT("Claims to check and approve"),
  money: markT("Money In vs Out, month by month"),
  projects: markT("What each project has received and spent"),
  payroll: markT("Salaries month by month"),
  attendance: markT("Who is in, late or absent"),
  leave: markT("Requests waiting for an answer"),
  reports: markT("Leads and attendance in numbers"),
  team: markT("Your team today, and each person's day"),
};

function HubScreen({ navigation, route }) {
  const hub = route?.params?.hub || "sales";
  const info = HUBS[hub] || HUBS.sales;
  const { permissions } = useMyPermissions();
  const items = hubItems(hub, permissions);
  // The Work tab is long enough to need headings; the others are one group.
  const groups = hub === "work" ? SECTIONS.map((section) => ({ ...section, items: items.filter((item) => item.section === section.key) })) : [{ key: hub, items }];

  return (
    <Screen testID={`hub-${hub}`}>
      <ScreenHeader title={t(info.title)} subtitle={t(info.subtitle)} />

      {permissions === null ? (
        <>
          <GenericSkeletonRow />
          <GenericSkeletonRow />
        </>
      ) : null}

      {permissions !== null && items.length === 0 ? (
        <EmptyState icon={info.icon} text={t("Nothing here for your role yet.")} testID={`hub-${hub}-empty`} />
      ) : null}

      {groups.map((group) => (
        <ListGroup key={group.key} title={group.title ? t(group.title) : undefined} testID={`hub-${hub}-group-${group.key}`}>
          {group.items.map((item) => (
            <ListRow
              key={item.key}
              icon={item.icon}
              title={t(item.label)}
              subtitle={SUBTITLES[item.key] ? t(SUBTITLES[item.key]) : undefined}
              onPress={() => openShortcut(navigation.navigate, item)}
              testID={`hub-item-${item.key}`}
            />
          ))}
        </ListGroup>
      ))}
    </Screen>
  );
}

export default HubScreen;
