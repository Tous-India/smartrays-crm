import { useState } from "react";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import SegmentedControl from "../../../components/SegmentedControl";
import TextField from "../../../components/TextField";
import ListState from "../../../components/ListState";
import ServiceRow from "../components/ServiceRow";
import ListItem from "../../../components/ListItem";
import useMyPermissions, { can } from "../../../hooks/useMyPermissions";
import useServerData from "../../../hooks/useServerData";
import useUserDirectory from "../../../hooks/useUserDirectory";
import { listServices } from "../api/serviceApi";
import { SERVICE_STATUS, sortByUrgency } from "../services.utils";
import { SCREENS } from "../../../constants/screens.constants";
import { markT, t } from "../../../i18n";
import { StyleSheet, View } from "react-native";
import { spacing } from "../../../theme";

/**
 * My Services (app-plan.md §1.6): To Do and Completed, exactly what the
 * server returns for the caller — an employee's own, a manager's team and
 * own — ordered overdue → due soonest → undated. Tap a row for the detail.
 *
 * 2026-12-11 (app B3): the Service tab is also the way to complaints (every
 * staff member: the full list for assigners, "My complaints" for the rest,
 * as on the web) and to AMC contracts (amc.view). In the field app this
 * screen sits in the stack (`withBack`), opened from Me.
 */
const FILTERS = [
  { value: SERVICE_STATUS.TODO, label: markT("To Do") },
  { value: SERVICE_STATUS.COMPLETED, label: markT("Completed") },
];

function ServicesScreen({ navigation, route }) {
  const { permissions } = useMyPermissions();
  const isAssigner = can(permissions, "complaints", "assign") || can(permissions, "complaints", "view_all");
  const [status, setStatus] = useState(SERVICE_STATUS.TODO);
  const services = useServerData(async () => sortByUrgency((await listServices(status)).data.data), {
    initialData: [],
    deps: [status],
  });
  const { nameById } = useUserDirectory();
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  // Search (2026-12-10, redesign C): the title, the description or who assigned it.
  const rows = services.data.filter(
    (service) => !needle || [service.title, service.description, nameById.get(service.createdById)].some((text) => String(text || "").toLowerCase().includes(needle))
  );

  return (
    <Screen onRefresh={services.refetch} refreshing={services.isRefreshing} testID="services-screen">
      <ScreenHeader title={t("Services")} subtitle={t("Work assigned to you")} onBack={route?.params?.withBack ? () => navigation.goBack() : undefined} />
      <ListItem
        icon="alert-circle"
        tone="danger"
        title={isAssigner ? t("Complaints") : t("My complaints")}
        subtitle={isAssigner ? t("Assign, follow up and share the complaint link") : t("Complaints assigned to you")}
        onPress={() => navigation.navigate(SCREENS.COMPLAINTS)}
        testID="services-open-complaints"
      />
      {can(permissions, "amc", "view") ? (
        <ListItem
          icon="shield-checkmark"
          tone="success"
          title={t("AMC")}
          subtitle={t("Contracts ending soon come first")}
          onPress={() => navigation.navigate(SCREENS.AMC_LIST)}
          testID="services-open-amc"
        />
      ) : null}
      <View style={styles.gap} />
      <SegmentedControl options={FILTERS.map((option) => ({ ...option, label: t(option.label) }))} value={status} onChange={setStatus} testID="services-filter" />
      {services.data.length > 3 ? (
        <TextField value={query} onChangeText={setQuery} placeholder={t("Search services")} accessibilityLabel={t("Search services")} containerStyle={styles.search} testID="services-search" />
      ) : null}

      <ListState
        isLoading={services.isLoading}
        error={services.error}
        isEmpty={rows.length === 0}
        emptyText={needle ? t("None match.") : status === SERVICE_STATUS.TODO ? t("Nothing to do — no services assigned to you.") : t("No completed services yet.")}
        onRetry={services.refetch}
        skeleton="service"
        testID="services-list"
      />

      {!services.isLoading && !services.error
        ? rows.map((service) => (
            <ServiceRow
              key={service._id}
              service={service}
              assignedByName={nameById.get(service.createdById)}
              onPress={() => navigation.navigate(SCREENS.SERVICE_DETAIL, { serviceId: service._id })}
            />
          ))
        : null}
    </Screen>
  );
}

const styles = StyleSheet.create({ search: { marginTop: spacing.md, marginBottom: 0 }, gap: { height: spacing.sm } });

export default ServicesScreen;
