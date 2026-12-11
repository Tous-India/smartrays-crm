import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import ListItem from "../../../components/ListItem";
import EmptyState from "../../../components/EmptyState";
import { GenericSkeletonRow } from "../../../components/Skeleton";
import useMyPermissions from "../../../hooks/useMyPermissions";
import { hubItems } from "../../../navigation/tabs.config";
import { markT, t } from "../../../i18n";

/**
 * A tab that is a short list of screens (2026-12-11, redesign B1): Sales
 * (leads, customers, site visits) and Money (payments, expenses, money in
 * vs out, projects, payroll). One big row per screen this person may open —
 * the same permissions as the web's sidebar — each opening that screen.
 *
 * `route.params.hub` picks the list ("sales", "money", "fieldMoney").
 */
const HUBS = {
  sales: { title: markT("Sales"), subtitle: markT("Leads, customers and site visits"), icon: "funnel" },
  money: { title: markT("Money"), subtitle: markT("Payments, expenses and project money"), icon: "wallet" },
  fieldMoney: { title: markT("Money"), subtitle: markT("Payments, expenses and project money"), icon: "wallet" },
};

const SUBTITLES = {
  leads: markT("Calls, follow-ups and new leads"),
  customers: markT("Customers, their AMC and payments"),
  visits: markT("Today's site visits and where staff are"),
  payments: markT("Money received from customers"),
  expenses: markT("Claims to check and approve"),
  money: markT("Money In vs Out, month by month"),
  projects: markT("What each project has received and spent"),
  payroll: markT("Salaries month by month"),
};

function HubScreen({ navigation, route }) {
  const hub = route?.params?.hub || "sales";
  const info = HUBS[hub] || HUBS.sales;
  const { permissions } = useMyPermissions();
  const items = hubItems(hub, permissions);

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

      {items.map((item) => (
        <ListItem
          key={item.key}
          icon={item.icon}
          tone={item.tone}
          title={t(item.label)}
          subtitle={SUBTITLES[item.key] ? t(SUBTITLES[item.key]) : undefined}
          onPress={() => navigation.navigate(item.screen, item.params)}
          testID={`hub-item-${item.key}`}
        />
      ))}
    </Screen>
  );
}

export default HubScreen;
