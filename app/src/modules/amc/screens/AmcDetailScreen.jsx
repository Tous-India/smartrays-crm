import { Fragment, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import SectionTitle from "../../../components/SectionTitle";
import ListItem from "../../../components/ListItem";
import ListState from "../../../components/ListState";
import StatusPill from "../../../components/StatusPill";
import Button from "../../../components/Button";
import ErrorBanner from "../../../components/ErrorBanner";
import ErrorState from "../../../components/ErrorState";
import ConfirmSheet from "../../../components/ConfirmSheet";
import OpenInCrmButton from "../../../components/OpenInCrmButton";
import useServerData from "../../../hooks/useServerData";
import useMyPermissions, { can } from "../../../hooks/useMyPermissions";
import { listAmc, renewAmc } from "../api/amcApi";
import { listServices } from "../../services/api/serviceApi";
import { amcServiceLabel, amcState, includedServices, visitGroupsFor, visitsText } from "../amc.utils";
import { SERVICE_STATUS, isOverdue } from "../../services/services.utils";
import { formatAmount } from "../../expenses/expenses.utils";
import { formatDate } from "../../../utils/date.utils";
import { messageFromError } from "../../../utils/apiError.utils";
import { confirmDone } from "../../../feedback/feedback";
import { SCREENS } from "../../../constants/screens.constants";
import { colors, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";

/**
 * One AMC contract (2026-12-11, app B3): whose it is, its dates and amount,
 * the services it includes (read-only, 2026-12-15) and who does them, and its
 * visits grouped by service — the services the daily job adds, among those
 * this person may see. The server has no "one AMC" endpoint, so the
 * contract is read from the list (GET /amc), within the same scope.
 *
 * amc.edit: "Renew for one more year" — the server's own defaults (starts
 * where this one ends, one year, same amount and services), after
 * asking; it opens the new term. Other changes are on the web.
 *
 * route.params.amcId.
 */
function addOneYear(value) {
  const date = new Date(value);
  date.setFullYear(date.getFullYear() + 1);
  return date;
}

function AmcDetailScreen({ route, navigation }) {
  const { amcId } = route.params;
  const { permissions } = useMyPermissions();
  const canEdit = can(permissions, "amc", "edit");
  const canSeeCustomer = can(permissions, "customers", "view");
  const canSeeServices = can(permissions, "services", "view");
  const contract = useServerData(async () => ((await listAmc()).data.data || []).find((record) => String(record._id) === String(amcId)) || null, { deps: [amcId] });
  const services = useServerData(async () => (canSeeServices ? (await listServices()).data.data || [] : []), { initialData: [], deps: [canSeeServices] });
  const [askRenew, setAskRenew] = useState(false);
  const [renewing, setRenewing] = useState(false);
  const [renewError, setRenewError] = useState(null);

  const record = contract.data;

  if (!record) {
    return (
      <Screen onRefresh={contract.refetch} refreshing={contract.isRefreshing} testID="amc-detail-screen">
        <ScreenHeader title={t("AMC")} onBack={() => navigation.goBack()} />
        {!contract.isLoading && !contract.error ? (
          <ErrorState message={t("This AMC is not in your list any more.")} onRetry={contract.refetch} testID="amc-detail-missing" />
        ) : (
          <ListState isLoading={contract.isLoading} error={contract.error} onRetry={contract.refetch} isEmpty={false} testID="amc-detail" />
        )}
      </Screen>
    );
  }

  const state = amcState(record);
  const visitGroups = visitGroupsFor(services.data || [], record);
  const staffNames = (record.cleaningStaff || []).map((person) => person.name).filter(Boolean);
  const rows = [
    [t("Start"), formatDate(record.startDate), "amc-start"],
    [t("Ends"), formatDate(record.renewalDate), "amc-end"],
    [t("Amount"), record.amount ? formatAmount(record.amount) : null, "amc-amount"],
    [t("AMC staff"), staffNames.length ? staffNames.join(", ") : null, "amc-staff"],
  ].filter(([, value]) => value);
  const canRenew = canEdit && record.status === "active";
  const newEnd = addOneYear(record.renewalDate);

  async function renew() {
    setRenewing(true);
    setRenewError(null);
    try {
      const response = await renewAmc(amcId);
      setAskRenew(false);
      confirmDone(t("AMC renewed"));
      const renewed = response.data?.data;
      if (renewed?._id) {
        navigation.replace(SCREENS.AMC_DETAIL, { amcId: renewed._id });
      } else {
        await contract.refetch();
      }
    } catch (error) {
      setAskRenew(false);
      setRenewError(messageFromError(error));
    } finally {
      setRenewing(false);
    }
  }

  return (
    <Screen onRefresh={contract.refetch} refreshing={contract.isRefreshing} testID="amc-detail-screen">
      <ScreenHeader title={record.customerName || t("AMC")} subtitle={t("Annual maintenance contract")} onBack={() => navigation.goBack()} />

      <Card>
        <View style={styles.pills}>
          <StatusPill label={state.label} tone={state.tone} testID="amc-detail-state" />
        </View>
        {rows.map(([label, value, testID]) => (
          <View key={label} style={styles.row}>
            <Text style={[typography.small, styles.label]}>{label}</Text>
            <Text style={[typography.body, styles.value]} testID={testID}>
              {value}
            </Text>
          </View>
        ))}
      </Card>

      <SectionTitle title={t("Services included")} style={styles.section} />
      <Card>
        {includedServices(record).map((item) => (
          <View key={item.type} style={styles.row}>
            <Text style={typography.body}>{amcServiceLabel(item)}</Text>
            <Text style={[typography.small, styles.label]} testID={`amc-service-${item.type}`}>
              {[visitsText(item.visitsPerYear), item.staffName].filter(Boolean).join(" · ")}
            </Text>
          </View>
        ))}
      </Card>

      {canSeeCustomer ? (
        <ListItem
          icon="business-outline"
          title={record.customerName || t("Customer")}
          subtitle={t("Open the customer")}
          onPress={() => navigation.navigate(SCREENS.CUSTOMER_DETAIL, { customerId: record.customerId })}
          testID="amc-open-customer"
        />
      ) : null}

      <ErrorBanner message={renewError} testID="amc-renew-error" />
      {canRenew ? (
        <Button title={t("Renew for one more year")} icon="refresh-circle" size="lg" onPress={() => setAskRenew(true)} style={styles.renew} testID="amc-renew" />
      ) : null}

      {canSeeServices ? (
        <>
          <SectionTitle title={t("AMC visits")} style={styles.section} />
          <ListState
            isLoading={services.isLoading}
            error={services.error}
            onRetry={services.refetch}
            isEmpty={visitGroups.length === 0}
            emptyText={t("No AMC visits yet.")}
            emptyIcon="construct-outline"
            skeletonCount={1}
            testID="amc-visits"
          />
          {visitGroups.map((group) => (
            <Fragment key={group.type}>
              <Text style={[typography.label, styles.group]} testID={`amc-visits-${group.type}`}>
                {group.label}
              </Text>
              {group.visits.map((service) => {
                const done = service.status === SERVICE_STATUS.COMPLETED;
                const late = isOverdue(service);
                return (
                  <ListItem
                    key={service._id}
                    icon={done ? "checkmark-circle-outline" : group.type === "panel_cleaning" ? "water-outline" : "construct-outline"}
                    title={service.dueDate ? formatDate(service.dueDate) : t("No due date")}
                    right={<StatusPill label={done ? t("Done") : late ? t("Overdue") : t("To Do")} tone={done ? "success" : late ? "danger" : "info"} />}
                    onPress={() => navigation.navigate(SCREENS.AMC_SERVICE_DETAIL, { serviceId: service._id, hideEdit: true })}
                    testID={`amc-visit-${service._id}`}
                  />
                );
              })}
            </Fragment>
          ))}
        </>
      ) : null}

      {canEdit ? <OpenInCrmButton path="/amc" title={t("Change this AMC in the CRM")} style={styles.crm} testID="amc-detail-open-crm" /> : null}

      <ConfirmSheet
        visible={askRenew}
        title={t("Renew this AMC?")}
        amount={record.amount ? formatAmount(record.amount) : undefined}
        lines={[record.customerName, t("New term: {start} to {end}", { start: formatDate(record.renewalDate), end: formatDate(newEnd) }), t("This term is then marked ended.")]}
        confirmTitle={t("Renew")}
        confirmIcon="refresh-circle"
        busy={renewing}
        onConfirm={renew}
        onCancel={() => setAskRenew(false)}
        testID="amc-renew-confirm"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  pills: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginBottom: spacing.xs },
  row: { paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.cardBorder },
  label: { color: colors.textSecondary },
  value: { marginTop: 2 },
  renew: { marginTop: spacing.md },
  section: { marginTop: spacing.xl },
  group: { color: colors.textSecondary, marginTop: spacing.sm, marginBottom: spacing.xs },
  crm: { marginTop: spacing.lg, marginBottom: spacing.lg },
});

export default AmcDetailScreen;
