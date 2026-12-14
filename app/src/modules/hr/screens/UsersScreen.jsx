import { useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import SegmentedControl from "../../../components/SegmentedControl";
import ListState from "../../../components/ListState";
import ListGroup from "../../../components/ListGroup";
import ListRow from "../../../components/ListRow";
import SearchBar from "../../../components/SearchBar";
import Tag from "../../../components/Tag";
import Button from "../../../components/Button";
import useServerData from "../../../hooks/useServerData";
import useDepartmentLabels from "../../../hooks/useDepartmentLabels";
import useSessionStore from "../../../store/sessionStore";
import useMyPermissions, { can } from "../../../hooks/useMyPermissions";
import { listUsers } from "../api/hrApi";
import { crmUrl, departmentLine } from "../hr.utils";
import { roleTitle } from "../../../constants/roles.constants";
import { SCREENS } from "../../../constants/screens.constants";
import { spacing } from "../../../theme";
import { t } from "../../../i18n";

/**
 * People (2026-12-11, app parity B5) — the web's user list. `GET /users`
 * is scoped by the server: everyone for users.view_all, the direct reports
 * for view_team (a manager's own team). A name, email or phone search, and
 * Active / Inactive. The admin adds a person here (Add person); everyone
 * else reads. A row opens the person. Teams and permission templates stay
 * on the web ("Open in CRM").
 */
function UsersScreen({ navigation }) {
  useDepartmentLabels();
  const user = useSessionStore((state) => state.user);
  const isAdmin = user?.role === "admin";
  const { permissions } = useMyPermissions();
  const [active, setActive] = useState("true");
  const [query, setQuery] = useState("");
  const people = useServerData(async () => (await listUsers({ isActive: active })).data.data, { initialData: [], deps: [active] });
  const needle = query.trim().toLowerCase();
  const rows = (people.data || [])
    .filter((person) => person.role !== "customer")
    .filter((person) => !needle || [person.name, person.email, person.phone].some((value) => String(value || "").toLowerCase().includes(needle)));
  const teamsUrl = isAdmin ? crmUrl("/settings/teams") : null;
  const permissionsUrl = isAdmin ? crmUrl("/settings/permissions") : null;

  return (
    <Screen onRefresh={people.refetch} refreshing={people.isRefreshing} testID="users-screen">
      <ScreenHeader
        title={t("People")}
        subtitle={can(permissions, "users", "view_all") ? t("Everyone") : t("Your team")}
        onBack={() => navigation.goBack()}
      />

      {isAdmin ? (
        <Button title={t("Add person")} icon="person-add-outline" onPress={() => navigation.navigate(SCREENS.ADD_USER)} style={styles.add} testID="users-add" />
      ) : null}

      <View style={styles.filter}>
        <SegmentedControl
          options={[
            { value: "true", label: t("Active") },
            { value: "false", label: t("Inactive") },
          ]}
          value={active}
          onChange={setActive}
          testID="users-active"
        />
      </View>
      <SearchBar
        value={query}
        onChangeText={setQuery}
        placeholder={t("Search name, email or phone")}
        accessibilityLabel={t("Search name, email or phone")}
        style={styles.search}
        testID="users-search"
      />

      <ListState
        isLoading={people.isLoading}
        error={people.error}
        onRetry={people.refetch}
        isEmpty={!people.isLoading && !people.error && rows.length === 0}
        emptyText={needle ? t("None match.") : t("No one here.")}
        skeleton="team"
        testID="users-list"
      />

      {people.error ? null : (
        <ListGroup>
          {rows.map((person) => (
            <ListRow
              key={person._id}
              icon="person-outline"
              title={person.name}
              // Role, then the job title when set (2026-12-14), then department · work type.
              subtitle={[roleTitle(person.role), person.designation, departmentLine(person)].filter(Boolean).join(" · ")}
              right={person.isActive === false ? <Tag label={t("Inactive")} tone="neutral" /> : null}
              onPress={() => navigation.navigate(SCREENS.USER_DETAIL, { userId: person._id, name: person.name })}
              testID={`users-row-${person._id}`}
            />
          ))}
        </ListGroup>
      )}

      {teamsUrl ? <Button title={t("Teams — open in CRM")} icon="open-outline" variant="ghost" onPress={() => Linking.openURL(teamsUrl)} testID="users-teams-crm" /> : null}
      {permissionsUrl ? (
        <Button title={t("Permissions — open in CRM")} icon="open-outline" variant="ghost" onPress={() => Linking.openURL(permissionsUrl)} testID="users-permissions-crm" />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  add: { marginBottom: spacing.md },
  filter: { marginBottom: spacing.xs },
  search: { marginBottom: spacing.lg },
});

export default UsersScreen;
