import { Linking, Pressable, StyleSheet, Text } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import ListState from "../../../components/ListState";
import ListGroup from "../../../components/ListGroup";
import ListRow from "../../../components/ListRow";
import useServerData from "../../../hooks/useServerData";
import { getMyTeam } from "../api/hrApi";
import { colors, layout, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";

/**
 * My team (2026-12-11, app parity B5) — the web's /team for staff: who
 * leads my team and who else is on it. `GET /teams/mine`. Like the web it
 * shows nobody's attendance or leave — only who you work with. Phone and
 * email appear only when the team shares them (the server leaves them out
 * otherwise); a phone number is one tap to call.
 */
function MyTeamScreen({ navigation }) {
  const team = useServerData(async () => (await getMyTeam()).data.data);
  const data = team.data;
  const people = data ? [...(data.head ? [{ ...data.head, isHead: true }] : []), ...(data.members || []).filter((member) => String(member._id) !== String(data.head?._id))] : [];

  return (
    <Screen onRefresh={team.refetch} refreshing={team.isRefreshing} testID="my-team-screen">
      <ScreenHeader title={t("My team")} subtitle={data?.name || t("The people you work with")} onBack={() => navigation.goBack()} />
      <ListState
        isLoading={team.isLoading}
        error={team.error}
        onRetry={team.refetch}
        isEmpty={!team.isLoading && !team.error && !data}
        emptyText={t("You are not in a team yet.")}
        testID="my-team"
      />
      <ListGroup>
        {people.map((person) => (
          <ListRow
            key={person._id}
            icon={person.isHead ? "star-outline" : "person-outline"}
            title={person.name}
            subtitle={[person.isHead ? t("Team head") : null, person.phone, person.email].filter(Boolean).join(" · ") || null}
            right={
              person.phone ? (
                <Pressable
                  onPress={() => Linking.openURL(`tel:${person.phone}`)}
                  accessibilityRole="button"
                  accessibilityLabel={t("Call {name}", { name: person.name })}
                  style={styles.call}
                  testID={`my-team-call-${person._id}`}
                >
                  <Ionicons name="call-outline" size={24} color={colors.brandNavy} />
                </Pressable>
              ) : null
            }
            testID={`my-team-person-${person._id}`}
          />
        ))}
      </ListGroup>
      {data && people.length === 0 ? <Text style={styles.empty}>{t("No teammates yet.")}</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  call: { width: layout.minTap, height: layout.minTap, alignItems: "center", justifyContent: "center" },
  empty: { ...typography.small, textAlign: "center", marginTop: spacing.md },
});

export default MyTeamScreen;
