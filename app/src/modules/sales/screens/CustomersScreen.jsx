import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import Card from "../../../components/Card";
import StatusPill from "../../../components/StatusPill";
import ListState from "../../../components/ListState";
import TextField from "../../../components/TextField";
import SegmentedControl from "../../../components/SegmentedControl";
import { CallIconButton } from "../components/ContactButtons";
import OpenInCrmButton from "../../../components/OpenInCrmButton";
import useMyPermissions, { can } from "../../../hooks/useMyPermissions";
import useServerData from "../../../hooks/useServerData";
import { listCustomers } from "../api/salesApi";
import { customerStatus } from "../sales.utils";
import { SEARCH_DELAY_MS } from "./LeadsScreen";
import { SCREENS } from "../../../constants/screens.constants";
import { colors, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";

/**
 * Customers (2026-12-10, app redesign phase B): the same list the web shows
 * this person, newest first, each with its main contact and a Call button.
 * Search by company, phone or email; Active / Inactive / All.
 *
 * 2026-12-11 (app B3): also in the field app (sales associate, accountant —
 * whoever has customers.view). New customers come from a won lead; the full
 * add-customer form is on the web ("Open in CRM", customers.create).
 */
function CustomersScreen({ navigation }) {
  const { permissions } = useMyPermissions();
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("active");

  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const customers = useServerData(async () => (await listCustomers({ search, status: status === "all" ? "" : status })).data.data, {
    initialData: [],
    deps: [search, status],
  });
  const rows = customers.data || [];

  return (
    <Screen onRefresh={customers.refetch} refreshing={customers.isRefreshing} testID="customers-screen">
      <ScreenHeader
        title={t("Customers")}
        subtitle={customers.isLoading ? undefined : t("{count} shown", { count: rows.length })}
        onBack={() => navigation.goBack()}
      />
      <TextField
        value={query}
        onChangeText={setQuery}
        placeholder={t("Search company, phone or email")}
        accessibilityLabel={t("Search customers")}
        returnKeyType="search"
        testID="customers-search"
      />
      <View style={styles.filters}>
        <SegmentedControl
          options={[
            { value: "active", label: t("Active") },
            { value: "inactive", label: t("Inactive") },
            { value: "all", label: t("All") },
          ]}
          value={status}
          onChange={setStatus}
          testID="customers-status"
        />
      </View>

      <ListState
        isLoading={customers.isLoading}
        error={customers.error}
        onRetry={customers.refetch}
        isEmpty={rows.length === 0}
        emptyText={search ? t("No customers match.") : t("No customers here.")}
        skeleton="service"
        testID="customers-list"
      />

      {rows.map((customer) => (
        <CustomerRow key={customer._id} customer={customer} onPress={() => navigation.navigate(SCREENS.CUSTOMER_DETAIL, { customerId: customer._id })} />
      ))}

      {can(permissions, "customers", "create") ? (
        <OpenInCrmButton path="/customers" title={t("Add a customer in the CRM")} style={styles.crm} testID="customers-add-crm" />
      ) : null}
    </Screen>
  );
}

function CustomerRow({ customer, onPress }) {
  const pill = customerStatus(customer.customerStatus);
  const contact = customer.primaryContact;
  const phone = contact?.phone || customer.phone;
  const sub = [contact?.name, phone].filter(Boolean).join(" · ");

  return (
    <Card onPress={onPress} testID={`customer-row-${customer._id}`}>
      <View style={styles.row}>
        <View style={styles.text}>
          <Text style={[typography.body, styles.name]} numberOfLines={1}>
            {customer.companyName}
          </Text>
          {sub ? (
            <Text style={[typography.small, styles.sub]} numberOfLines={1}>
              {sub}
            </Text>
          ) : null}
          <View style={styles.pills}>
            <StatusPill label={pill.label} tone={pill.tone} />
          </View>
        </View>
        <CallIconButton phone={phone} testID={`customer-call-${customer._id}`} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  filters: { marginBottom: spacing.md },
  crm: { marginTop: spacing.lg, marginBottom: spacing.lg },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  text: { flex: 1 },
  name: { fontWeight: "700" },
  sub: { marginTop: 2, color: colors.textSecondary },
  pills: { flexDirection: "row", marginTop: spacing.sm },
});

export default CustomersScreen;
