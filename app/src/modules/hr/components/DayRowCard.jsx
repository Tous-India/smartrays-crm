import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@react-native-vector-icons/ionicons";
import Card from "../../../components/Card";
import Tag from "../../../components/Tag";
import Button from "../../../components/Button";
import { formatClockTime } from "../../attendance/attendance.utils";
import { STATE_TONES, departmentLine, flagLabel, formatHours, stateLabel } from "../hr.utils";
import { colors, spacing, typography } from "../../../theme";
import { t } from "../../../i18n";

/**
 * One person's day on the office attendance screen (2026-12-11, app parity
 * B5) — the web's DayRow as a card: name, department and work type, the
 * day's state, in / out / hours, the late and early lines with their
 * reasons, leave and short leave, a worked Sunday, the warning flags. The
 * admin's buttons sit under it, two to a row, each at least 52dp:
 * Confirm late / Ignore, Half day / Ignore early, Genuine / Fake, Approve
 * comp-off, Mark. Tapping the name opens the person's month.
 */
function DayRowCard({ row, isAdmin, onOpenMonth, onDecide }) {
  const { employee, record, state, flags = [] } = row;
  const id = employee._id;
  const late = record?.late;
  const early = record?.earlyCheckOut;
  const isLate = late && late.level !== "on_time";
  const lateWaiting = isLate && !late.decision;
  const earlyWaiting = early && !early.decision;
  const suspiciousWaiting = row.suspicious && !record?.suspicionReview;
  const sundayWaiting = row.sundayWorked && !row.compOffCredited && Boolean(record?._id);
  const photo = record?.checkIn?.photoUrl;

  const buttons = [];
  if (isAdmin && lateWaiting) {
    buttons.push({ key: "late-confirm", title: t("Confirm late"), variant: "danger", action: "late-confirm" });
    buttons.push({ key: "late-ignore", title: t("Ignore"), variant: "secondary", action: "late-ignore" });
  }
  if (isAdmin && earlyWaiting) {
    buttons.push({ key: "early-half", title: t("Half day"), variant: "danger", action: "early-half" });
    buttons.push({ key: "early-ignore", title: t("Ignore early"), variant: "secondary", action: "early-ignore" });
  }
  if (isAdmin && suspiciousWaiting) {
    buttons.push({ key: "suspicion-genuine", title: t("Genuine"), variant: "secondary", action: "genuine" });
    buttons.push({ key: "suspicion-fake", title: t("Fake"), variant: "danger", action: "fake" });
  }
  if (isAdmin && sundayWaiting) {
    buttons.push({ key: "sunday-approve", title: t("Approve comp-off"), variant: "primary", action: "sunday" });
  }
  if (photo) {
    buttons.push({ key: "photo", title: t("Photo"), icon: "image-outline", variant: "ghost", onPress: () => Linking.openURL(photo) });
  }
  if (isAdmin) {
    buttons.push({ key: "mark", title: t("Mark"), icon: "create-outline", variant: "secondary", action: "mark" });
  }

  const pairs = [];
  for (let index = 0; index < buttons.length; index += 2) pairs.push(buttons.slice(index, index + 2));

  return (
    <Card testID={`day-row-${id}`}>
      <Pressable
        onPress={() => onOpenMonth(row)}
        accessibilityRole="button"
        accessibilityLabel={t("{name}: this month", { name: employee.name })}
        style={({ pressed }) => [styles.head, pressed && styles.pressed]}
        testID={`day-row-open-${id}`}
      >
        <View style={styles.who}>
          <Text style={[typography.body, styles.name]} numberOfLines={1}>
            {employee.name}
          </Text>
          <Text style={[typography.small, styles.sub]} numberOfLines={1}>
            {departmentLine(employee)}
          </Text>
        </View>
        <Tag label={stateLabel(state) || "—"} tone={STATE_TONES[state] || "neutral"} />
        <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
      </Pressable>

      <Text style={[typography.small, styles.times]}>
        {[
          t("In {time}", { time: record?.checkIn?.time ? formatClockTime(record.checkIn.time) : "—" }),
          record?.checkOut?.time ? t("Out {time}", { time: formatClockTime(record.checkOut.time) }) : row.stillOpen ? t("still on shift") : t("Out {time}", { time: "—" }),
          t("{hours} h", { hours: formatHours(row.hours) }),
        ].join(" · ")}
      </Text>

      {record?.adminMark ? (
        <Text style={[typography.small, styles.line]} testID={`day-row-marked-${id}`}>
          {t("Marked by admin")}
          {record.adminMark.note ? `: ${record.adminMark.note}` : ""}
        </Text>
      ) : null}
      {isLate ? (
        <Text style={[typography.small, styles.line]} testID={`day-row-late-${id}`}>
          {t("Late {minutes} min:", { minutes: late.minutesLate })} {late.reason || t("no reason yet")}
          {late.decision ? ` · ${late.decision === "confirmed" ? t("Counted") : t("Excused")}` : ""}
        </Text>
      ) : null}
      {early ? (
        <Text style={[typography.small, styles.line]} testID={`day-row-early-${id}`}>
          {t("Left after {hours} h:", { hours: early.hours })} {early.reason || t("no reason yet")}
          {early.decision ? ` · ${early.decision === "half_day" ? t("Half day") : t("Excused")}` : ""}
        </Text>
      ) : null}
      {row.leave ? (
        <Text style={[typography.small, styles.line]}>
          {t("On leave")}
          {row.leave.reason ? `: ${row.leave.reason}` : ""}
        </Text>
      ) : null}
      {row.shortLeave ? (
        <Text style={[typography.small, styles.line]} testID={`short-leave-${id}`}>
          {t("Short leave from {from} for {hours} h", { from: row.shortLeave.from, hours: row.shortLeave.hours })}
          {row.shortLeave.reason ? `: ${row.shortLeave.reason}` : ""}
        </Text>
      ) : null}
      {row.sundayWorked ? (
        <Text style={[typography.small, styles.line]} testID={`day-row-sunday-${id}`}>
          {t("Worked on Sunday")}
          {row.compOffCredited ? ` · ${t("Comp-off given")}` : ""}
        </Text>
      ) : null}
      {flags.length ? (
        <View style={styles.flags} testID={`day-row-flags-${id}`}>
          {flags.map((flag, index) => (
            <Tag key={`${flag.code}-${index}`} label={flagLabel(flag.code)} tone={record?.suspicionReview?.decision === "genuine" ? "neutral" : "danger"} />
          ))}
          {record?.suspicionReview ? (
            <Tag
              label={record.suspicionReview.decision === "fake" ? t("Admin: fake") : t("Admin: genuine")}
              tone={record.suspicionReview.decision === "fake" ? "danger" : "success"}
            />
          ) : null}
        </View>
      ) : null}

      {pairs.map((pair) => (
        <View key={pair.map((button) => button.key).join("-")} style={styles.buttons}>
          {pair.map((button) => (
            <Button
              key={button.key}
              title={button.title}
              icon={button.icon}
              variant={button.variant}
              onPress={button.onPress || (() => onDecide(row, button.action))}
              style={styles.button}
              testID={`${button.key}-${id}`}
            />
          ))}
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 48 },
  pressed: { opacity: 0.8 },
  who: { flex: 1 },
  name: { fontWeight: "700", color: colors.textPrimary },
  sub: { color: colors.textSecondary },
  times: { marginTop: spacing.xs, color: colors.textLabel },
  line: { marginTop: spacing.xs, color: colors.textPrimary },
  flags: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs, marginTop: spacing.sm },
  buttons: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.sm },
  button: { flex: 1 },
});

export default DayRowCard;
