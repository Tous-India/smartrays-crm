import { useState } from "react";
import { View, StyleSheet } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import SegmentedControl from "../../../components/SegmentedControl";
import TeamLeaveSection from "../../team/components/TeamLeaveSection";
import useServerData from "../../../hooks/useServerData";
import useUserDirectory from "../../../hooks/useUserDirectory";
import useIsOnline from "../../../hooks/useIsOnline";
import useMyPermissions, { can } from "../../../hooks/useMyPermissions";
import { listAllLeaves, listTeamLeaves } from "../../team/api/teamApi";
import { spacing } from "../../../theme";
import { t } from "../../../i18n";

/**
 * Leave requests for the office (2026-12-10, app redesign phase E):
 * everyone's (leave.view_all) or the team's, Waiting first. Approve asks
 * first and says whether the day will be paid (TeamLeaveSection).
 */
function LeaveApprovalsScreen({ navigation, route }) {
  const { permissions } = useMyPermissions();
  const { nameById } = useUserDirectory();
  const isOnline = useIsOnline();
  const all = can(permissions, "leave", "view_all");
  const [view, setView] = useState("pending");

  const leaves = useServerData(async () => (permissions ? (await (all ? listAllLeaves() : listTeamLeaves())).data.data : null), {
    deps: [all, Boolean(permissions)],
  });
  const items = leaves.data || [];
  const shown = { ...leaves, data: leaves.data ? items.filter((leave) => (view === "pending" ? leave.status === "pending" : leave.status !== "pending")) : null };

  return (
    <Screen onRefresh={leaves.refetch} refreshing={leaves.isRefreshing} testID="leave-approvals-screen">
      <ScreenHeader title={t("Leave requests")} subtitle={all ? t("Everyone") : t("Your team")} onBack={route?.params?.asTab ? undefined : () => navigation.goBack()} />
      <View style={styles.filter}>
        <SegmentedControl
          options={[
            { value: "pending", label: `${t("Waiting")} (${items.filter((leave) => leave.status === "pending").length})` },
            { value: "decided", label: t("Decided") },
          ]}
          value={view}
          onChange={setView}
          testID="leave-approvals-view"
        />
      </View>
      <TeamLeaveSection
        leaves={shown}
        nameById={nameById}
        canApprove={can(permissions, "leave", "approve")}
        canDecline={can(permissions, "leave", "decline")}
        isOnline={isOnline}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({ filter: { marginBottom: spacing.md } });

export default LeaveApprovalsScreen;
