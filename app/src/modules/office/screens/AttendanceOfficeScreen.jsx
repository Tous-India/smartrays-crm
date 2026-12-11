import { useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text } from "react-native";
import Screen from "../../../components/Screen";
import ScreenHeader from "../../../components/ScreenHeader";
import ListState from "../../../components/ListState";
import TextField from "../../../components/TextField";
import DayBar from "../../../components/DayBar";
import Button from "../../../components/Button";
import ConfirmSheet from "../../../components/ConfirmSheet";
import ErrorBanner from "../../../components/ErrorBanner";
import DayRowCard from "../../hr/components/DayRowCard";
import NoteSheet from "../../hr/components/NoteSheet";
import useServerData from "../../../hooks/useServerData";
import useSessionStore from "../../../store/sessionStore";
import useMyPermissions, { can } from "../../../hooks/useMyPermissions";
import { approveSunday, decideEarly, decideLate, getAttendanceDay, markByAdmin, reviewSuspicion } from "../../hr/api/hrApi";
import { DAY_TABS, MARK_OPTIONS, STATE_TONES, countRows, crmUrl, rowMatchesTab } from "../../hr/hr.utils";
import { todayKey } from "../../live/live.utils";
import { messageFromError } from "../../../utils/apiError.utils";
import { confirmDone } from "../../../feedback/feedback";
import { SCREENS } from "../../../constants/screens.constants";
import { colors, radius, spacing, typography } from "../../../theme";
import { TONES } from "../../../theme/tones";
import { markT, t } from "../../../i18n";

/** A record's day on India's calendar, "YYYY-MM-DD". */
export function recordDayKey(record) {
  return todayKey(new Date(record.date));
}

/**
 * The admin's decisions that need only a yes (the ones that need words go
 * through NoteSheet). Each says, in the sheet, what it does to pay — the
 * server applies the rule; these words only tell the admin.
 */
const DECISIONS = {
  "late-confirm": {
    title: markT("Confirm late?"),
    effect: markT("It counts toward the month's late deduction."),
    confirm: markT("Yes, count as late"),
    tone: "danger",
    done: markT("Counted as late"),
    run: (row) => decideLate(row.record._id, "confirmed"),
  },
  "late-ignore": {
    title: markT("Excuse this late check-in?"),
    effect: markT("It does not count as late."),
    confirm: markT("Yes, excuse"),
    done: markT("Late excused"),
    run: (row) => decideLate(row.record._id, "ignored"),
  },
  "early-half": {
    title: markT("Make it a half day?"),
    effect: markT("Half a day's pay is deducted."),
    confirm: markT("Yes, half day"),
    tone: "danger",
    done: markT("Made a half day"),
    run: (row) => decideEarly(row.record._id, "half_day"),
  },
  "early-ignore": {
    title: markT("Excuse the early check-out?"),
    effect: markT("Nothing is deducted."),
    confirm: markT("Yes, excuse"),
    done: markT("Early check-out excused"),
    run: (row) => decideEarly(row.record._id, "ignored"),
  },
  genuine: {
    title: markT("Mark as genuine?"),
    effect: markT("The warning is cleared for this day."),
    confirm: markT("Yes, genuine"),
    done: markT("Marked genuine"),
    run: (row) => reviewSuspicion(row.record._id, "genuine", ""),
  },
  sunday: {
    title: markT("Approve the comp-off?"),
    effect: markT("They get 1 comp-off for working this Sunday."),
    confirm: markT("Yes, approve"),
    done: markT("Comp-off added"),
    run: (row) => approveSunday(row.record._id),
  },
};

/**
 * Attendance for one day (2026-12-11, app parity B5 — was a read-only list
 * of four statuses): the web's daily view on a phone. `GET /attendance/day`
 * gives one row per person in scope (everyone for attendance.view_all, the
 * team for view_team) with the server's own state, counts and flags. Count
 * tabs on top — Everyone, Present, Late, Orange, Absent, On leave,
 * Suspicious, Not checked in — then one card per person.
 *
 * The admin decides from the card: lates and early check-outs (Confirm /
 * Ignore, Half day / Ignore), suspicious check-ins (Genuine / Fake), a worked
 * Sunday's comp-off, and Mark (present / half day / absent / leave, with a
 * note). Each asks first. A manager sees the same day, read only (the
 * server allows these decisions to the admin alone). Tapping a name opens
 * that person's month. Office location and downloads stay on the web.
 */
function AttendanceOfficeScreen({ navigation }) {
  const today = todayKey();
  const user = useSessionStore((state) => state.user);
  const isAdmin = user?.role === "admin";
  const { permissions } = useMyPermissions();
  const [day, setDay] = useState(today);
  const [tab, setTab] = useState("all");
  const [query, setQuery] = useState("");
  const [asking, setAsking] = useState(null); // { row, action }
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);
  const [marking, setMarking] = useState(null); // row
  const [faking, setFaking] = useState(null); // row

  const view = useServerData(async () => (await getAttendanceDay(day)).data.data, { deps: [day], pollMs: day === today ? 60 * 1000 : 0 });
  const rows = view.data?.rows || [];
  const counts = countRows(rows);
  const needle = query.trim().toLowerCase();
  const shown = rows.filter((row) => rowMatchesTab(row, tab)).filter((row) => !needle || row.employee.name.toLowerCase().includes(needle));
  const webAttendance = crmUrl("/attendance");

  function decide(row, action) {
    if (action === "mark") {
      setMarking(row);
      return;
    }
    if (action === "fake") {
      setFaking(row);
      return;
    }
    setProblem(null);
    setAsking({ row, action });
  }

  async function runDecision() {
    const decision = DECISIONS[asking.action];
    setBusy(true);
    setProblem(null);
    try {
      await decision.run(asking.row);
      setAsking(null);
      confirmDone(t(decision.done));
      await view.refetch();
    } catch (error) {
      setProblem(messageFromError(error));
    } finally {
      setBusy(false);
    }
  }

  const decision = asking ? DECISIONS[asking.action] : null;
  const tabs = [{ key: "all", label: t("Everyone"), count: rows.length }, ...DAY_TABS.map((item) => ({ key: item.key, label: t(item.label), count: counts[item.key] || 0 }))];

  return (
    <Screen onRefresh={view.refetch} refreshing={view.isRefreshing} testID="attendance-office-screen">
      <ScreenHeader
        title={t("Attendance")}
        subtitle={can(permissions, "attendance", "view_all") ? t("Everyone") : t("Your team")}
        onBack={() => navigation.goBack()}
      />
      <DayBar
        dayKey={day}
        todayKey={today}
        maxKey={today}
        onChange={(key) => {
          setTab("all");
          setDay(key);
        }}
        testID="attendance-day"
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs} style={styles.tabStrip}>
        {tabs.map((item) => {
          const selected = tab === item.key;
          const tone = TONES[STATE_TONES[item.key]] || TONES.neutral;
          return (
            <Pressable
              key={item.key}
              onPress={() => setTab(item.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={`${item.label}: ${item.count}`}
              style={[styles.tab, item.count && item.key !== "all" ? { backgroundColor: tone.bg, borderColor: tone.border } : null, selected && styles.selected]}
              testID={`attendance-count-${item.key}`}
            >
              <Text style={[typography.title, { color: item.count && item.key !== "all" ? tone.fg : colors.textPrimary }]}>{item.count}</Text>
              <Text style={[typography.small, styles.tabLabel]} numberOfLines={1}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {rows.length > 5 ? <TextField value={query} onChangeText={setQuery} placeholder={t("Search by name")} accessibilityLabel={t("Search by name")} testID="attendance-search" /> : null}

      <ListState
        isLoading={view.isLoading}
        error={view.error}
        onRetry={view.refetch}
        isEmpty={!view.isLoading && !view.error && shown.length === 0}
        emptyText={rows.length ? t("No one is in this group for the day.") : t("Nothing recorded on this day.")}
        skeleton="team"
        testID="attendance-list"
      />

      {view.error
        ? null
        : shown.map((row) => (
            <DayRowCard
              key={row.employee._id}
              row={row}
              isAdmin={isAdmin}
              onDecide={decide}
              onOpenMonth={(picked) => navigation.navigate(SCREENS.MONTH_SHEET, { employeeId: picked.employee._id, name: picked.employee.name, month: day.slice(0, 7) })}
            />
          ))}

      {webAttendance ? (
        <Button
          title={t("Open in CRM")}
          icon="open-outline"
          variant="ghost"
          onPress={() => Linking.openURL(webAttendance)}
          style={styles.crm}
          testID="attendance-open-crm"
        />
      ) : null}
      {webAttendance ? <Text style={[typography.small, styles.crmNote]}>{t("Downloads and the office location are on the CRM website.")}</Text> : null}

      <ConfirmSheet
        visible={Boolean(asking)}
        title={decision ? t(decision.title) : ""}
        lines={asking ? [asking.row.employee.name, t(decision.effect)] : []}
        confirmTitle={decision ? t(decision.confirm) : ""}
        tone={decision?.tone}
        busy={busy}
        onCancel={() => setAsking(null)}
        onConfirm={runDecision}
        testID="attendance-confirm"
      >
        <ErrorBanner message={problem} testID="attendance-confirm-error" />
      </ConfirmSheet>

      <NoteSheet
        visible={Boolean(marking)}
        title={marking ? t("Mark {name}", { name: marking.employee.name }) : ""}
        options={MARK_OPTIONS.map((option) => ({ value: option.value, label: t(option.label) }))}
        initialChoice="present"
        noteLabel={t("Note (required)")}
        hint={t("Absent deducts 1 day, Half day ½ day. Leave uses the month's free paid day if it is still unused.")}
        saveTitle={t("Save mark")}
        onClose={() => setMarking(null)}
        onSave={async (status, note) => {
          await markByAdmin({ employeeId: marking.employee._id, date: day, status, note });
          setMarking(null);
          confirmDone(t("Attendance marked"));
          await view.refetch();
        }}
        testID="mark-sheet"
      />

      <NoteSheet
        visible={Boolean(faking)}
        title={faking ? t("Fake check-in — {name}", { name: faking.employee.name }) : ""}
        noteLabel={t("What was wrong?")}
        hint={t("This records your decision only — no pay changes by itself. To deduct, use Mark (Absent or Half day).")}
        saveTitle={t("Mark as fake")}
        saveVariant="danger"
        onClose={() => setFaking(null)}
        onSave={async (_choice, note) => {
          await reviewSuspicion(faking.record._id, "fake", note);
          setFaking(null);
          confirmDone(t("Marked as fake"));
          await view.refetch();
        }}
        testID="fake-sheet"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  tabStrip: { marginBottom: spacing.md, flexGrow: 0 },
  tabs: { gap: spacing.sm, paddingRight: spacing.sm },
  tab: {
    minWidth: 84,
    minHeight: 64,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    backgroundColor: colors.card,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    justifyContent: "center",
  },
  selected: { borderWidth: 2, borderColor: colors.brandNavy },
  tabLabel: { fontWeight: "600", color: colors.textLabel },
  crm: { marginTop: spacing.md },
  crmNote: { textAlign: "center", color: colors.textSecondary, marginBottom: spacing.lg },
});

export default AttendanceOfficeScreen;
