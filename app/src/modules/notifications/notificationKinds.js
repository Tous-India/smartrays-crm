/**
 * How each kind of notification looks in the list (2026-12-10, app redesign
 * phase F): an icon in the web's tone colours, so the list reads at a glance.
 */
const KINDS = [
  { prefix: "lead_", icon: "funnel", tone: "teal" },
  { prefix: "complaint_", icon: "alert-circle", tone: "danger" },
  { prefix: "service_", icon: "construct", tone: "info" },
  // AMC renewal and system warranty reminders (2026-12-11, app B3).
  { prefix: "amc_", icon: "shield-checkmark", tone: "success" },
  { prefix: "warranty_", icon: "shield-half", tone: "warning" },
  { prefix: "leave_", icon: "calendar", tone: "accent" },
  { prefix: "expense_", icon: "receipt", tone: "warning" },
  { prefix: "attendance_", icon: "time", tone: "success" },
  { prefix: "shift_", icon: "alarm", tone: "orange" },
  { prefix: "staff_location", icon: "location", tone: "danger" },
  { prefix: "ticket_", icon: "chatbubbles", tone: "progress" },
];

export function notificationKind(type) {
  const kind = KINDS.find((one) => String(type || "").startsWith(one.prefix));
  return kind || { icon: "notifications", tone: "neutral" };
}
