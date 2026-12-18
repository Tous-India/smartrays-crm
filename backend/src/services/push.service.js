import { sendPush } from "./webPush.service.js";
import { isDeadTokenError, isFcmEnabled, sendFcm } from "./fcm.service.js";
import PushSubscription from "../modules/notification/pushSubscription.model.js";
import DeviceToken from "../modules/notification/deviceToken.model.js";

/**
 * The one dispatcher behind `createNotification` (mobile-backend-plan.md
 * §2.3): web subscribers get Web Push exactly as before, app devices get
 * FCM, and the caller gets nothing back it did not get before. Both lists
 * are attempted in one go; every delivery is independent and never throws
 * — a dead subscription or token is deactivated, anything else is logged
 * and left for next time. The notification record itself was written
 * before this runs and is the source of truth whether or not any push
 * lands.
 */
export async function dispatchPush(userId, notification) {
  const subscriptions = await PushSubscription.find({ userId, isActive: true });
  const devices = isFcmEnabled() ? await DeviceToken.find({ userId, isActive: true }) : [];

  await Promise.all([
    ...subscriptions.map((subscription) => attemptWebPush(subscription, notification)),
    ...devices.map((device) => attemptFcm(device, notification)),
  ]);
}

/**
 * The web path, moved here from notification.service.js unchanged: a
 * 404/410 from the push service means the subscription is gone (the PWA
 * uninstalled, site data cleared) — deactivated, not deleted, so a later
 * re-subscribe of the same endpoint re-activates the same row.
 */
async function attemptWebPush(subscription, notification) {
  try {
    await sendPush(
      { endpoint: subscription.endpoint, keys: subscription.keys },
      { type: notification.type, message: notification.message, relatedEntity: notification.relatedEntity }
    );
  } catch (error) {
    console.error(
      `[notification] Push failed for subscription ${subscription._id} (user ${subscription.userId}):`,
      error.message
    );

    if (error.statusCode === 404 || error.statusCode === 410) {
      subscription.isActive = false;
      await subscription.save();
    }
  }
}

/**
 * The FCM path. A token FCM reports dead is deactivated exactly as a gone
 * web subscription is; a transient failure is logged and the row kept.
 */
async function attemptFcm(device, notification) {
  const presentation = presentationFor(notification.type);

  try {
    await sendFcm({
      token: device.token,
      title: presentation.title,
      body: notification.message,
      data: fcmData(notification),
      channelId: channelForApp(presentation.channelId, device.appVersion),
    });
    // A success is logged too: no error line used to be the only sign of one.
    console.log(`[notification] FCM sent ${notification.type} to device ${device._id} (user ${device.userId})`);
  } catch (error) {
    console.error(`[notification] FCM failed for device ${device._id} (user ${device.userId}):`, error.code || error.message);

    if (isDeadTokenError(error)) {
      device.isActive = false;
      await device.save();
    }
  }
}

const TEST_TITLE = "Smartrays CRM";
const TEST_BODY = "Test from Smartrays CRM — notifications are working ✓";

/**
 * "Send test notification" (owner, 15 Dec 2026): one push straight to the
 * person's phones. Writes no notification and no business record, only a log
 * line (and, as for any push, a token Firebase reports gone is switched off).
 * Answers `{ sent, reason, message }` in words the admin can act on.
 */
export async function sendTestPush(userId) {
  const answer = (sent, reason, message) => {
    console.log(`[notification] Test push for user ${userId}: sent ${sent}${reason ? ` (${reason})` : ""}`);
    return { sent, reason, message };
  };

  if (!isFcmEnabled()) {
    return answer(0, "push_disabled", "Push notifications are not switched on for this server");
  }

  const devices = await DeviceToken.find({ userId });
  const active = devices.filter((device) => device.isActive);

  if (devices.length === 0) {
    return answer(0, "no_app", "No app installed: nobody has signed in to the Smartrays app with this account");
  }
  if (active.length === 0) {
    return answer(0, "signed_out", "Signed out, or the app was removed. Open the app and sign in, then try again");
  }

  const reached = [];
  let otherError = null;

  for (const device of active) {
    try {
      await sendFcm({
        token: device.token,
        title: TEST_TITLE,
        body: TEST_BODY,
        data: { notificationId: "", type: "test_notification", module: "", id: "" },
        channelId: channelForApp(CHANNELS.GENERAL, device.appVersion),
      });
      reached.push(device);
    } catch (error) {
      console.error(`[notification] Test push failed for device ${device._id}:`, error.code || error.message);
      if (isDeadTokenError(error)) {
        device.isActive = false;
        await device.save();
      } else {
        otherError = error.code || "unknown error";
      }
    }
  }

  if (reached.length > 0) {
    const sentTo = `Sent to ${reached.length} device${reached.length === 1 ? "" : "s"}`;
    // What the phone itself said the last time the app opened.
    return reached.every((device) => device.notificationsAllowed === false)
      ? answer(reached.length, "notifications_off", `${sentTo}, but notifications are off on the phone. Turn them on in the app: Me → Phone pop-ups`)
      : answer(reached.length, null, sentTo);
  }

  return otherError
    ? answer(0, "failed", `Not sent: Firebase refused it (${otherError})`)
    : answer(0, "token_expired", "Token expired. Open the app once on the phone, then try again");
}

/**
 * The `data` envelope the app deep-links from: everything a string, as FCM
 * requires. `module`/`id` come from the notification's relatedEntity.
 */
export function fcmData(notification) {
  return {
    notificationId: String(notification._id),
    type: notification.type,
    module: notification.relatedEntity?.module ? String(notification.relatedEntity.module) : "",
    id: notification.relatedEntity?.id ? String(notification.relatedEntity.id) : "",
  };
}

/**
 * The Android channel each type lands in, and the title above the message.
 * Channel ids match what the app creates at start-up (NotificationChannels.kt):
 * a user can mute leave or attendance chatter without muting the tracking
 * notification, which lives in its own channel the service owns.
 */
const CHANNELS = {
  WORK: "smartrays_work",
  LEAVE: "smartrays_leave",
  ATTENDANCE: "smartrays_attendance",
  REMINDERS: "smartrays_reminders",
  GENERAL: "smartrays_general",
};

// App 2.6 made every channel high importance (owner, 15 Dec 2026: pushes must
// pop up). Android never lets an app raise a channel it already created, so
// the three quieter ones were replaced by new ids. An older app does not have
// those, and keeps its own.
const HIGH_CHANNELS = {
  [CHANNELS.LEAVE]: "smartrays_leave_v2",
  [CHANNELS.ATTENDANCE]: "smartrays_attendance_v2",
  [CHANNELS.GENERAL]: "smartrays_general_v2",
};

function channelForApp(channelId, appVersion) {
  const [major = 0, minor = 0] = String(appVersion || "").split(".").map((part) => Number.parseInt(part, 10) || 0);
  const hasHighChannels = major > 2 || (major === 2 && minor >= 6);
  return (hasHighChannels && HIGH_CHANNELS[channelId]) || channelId;
}

const PRESENTATION = {
  service_assigned: { title: "New service assigned", channelId: CHANNELS.WORK },
  project_assigned: { title: "Project assigned to you", channelId: CHANNELS.WORK },
  amc_assigned: { title: "AMC assigned to you", channelId: CHANNELS.WORK },
  leave_requested: { title: "Leave request", channelId: CHANNELS.LEAVE },
  leave_approved: { title: "Leave approved", channelId: CHANNELS.LEAVE },
  leave_declined: { title: "Leave declined", channelId: CHANNELS.LEAVE },
  leave_unapproved_absence: { title: "Absence recorded", channelId: CHANNELS.LEAVE },
  attendance_check_in: { title: "Check-in", channelId: CHANNELS.ATTENDANCE },
  attendance_check_out: { title: "Check-out", channelId: CHANNELS.ATTENDANCE },
  attendance_late: { title: "Late check-in", channelId: CHANNELS.ATTENDANCE },
  attendance_early_checkout: { title: "Early check-out", channelId: CHANNELS.ATTENDANCE },
  attendance_decision: { title: "Attendance decision", channelId: CHANNELS.ATTENDANCE },
  attendance_late_hours: { title: "Hours changed after payroll", channelId: CHANNELS.ATTENDANCE },
  attendance_break_in: { title: "Break", channelId: CHANNELS.ATTENDANCE },
  attendance_break_out: { title: "Break over", channelId: CHANNELS.ATTENDANCE },
  shift_open_reminder: { title: "Still checked in?", channelId: CHANNELS.REMINDERS },
  complaint_new: { title: "New customer complaint", channelId: CHANNELS.WORK },
  complaint_assigned: { title: "Complaint assigned to you", channelId: CHANNELS.WORK },
  complaint_status: { title: "Complaint update", channelId: CHANNELS.WORK },
  complaint_sent_back: { title: "Complaint sent back", channelId: CHANNELS.WORK },
  complaint_reminder: { title: "Complaint reminder", channelId: CHANNELS.REMINDERS },
  complaint_daily_summary: { title: "Complaints today", channelId: CHANNELS.GENERAL },
  staff_location_alert: { title: "Team member not tracked", channelId: CHANNELS.WORK },
  tracking_off: { title: "Tracking is off", channelId: CHANNELS.REMINDERS },
  // 2026-12-10 (app redesign): every CRM notification gets its own title, so a
  // pop-up never reads just "Smartrays". The app opens the matching screen.
  lead_created: { title: "New lead", channelId: CHANNELS.WORK },
  lead_assigned: { title: "Lead assigned to you", channelId: CHANNELS.WORK },
  lead_follow_up_due: { title: "Follow-up due", channelId: CHANNELS.REMINDERS },
  ticket_assigned: { title: "Ticket assigned to you", channelId: CHANNELS.WORK },
  expense_claimed: { title: "Expense claim to check", channelId: CHANNELS.WORK },
  expense_filed_for_you: { title: "Claim entered for you", channelId: CHANNELS.GENERAL },
  expense_approved: { title: "Expense approved", channelId: CHANNELS.GENERAL },
  expense_rejected: { title: "Expense rejected", channelId: CHANNELS.GENERAL },
  expense_paid_back: { title: "Expense paid back", channelId: CHANNELS.GENERAL },
  // 2026-12-11 (owner, Parts 3 and 4): money due on a project, AMC renewal, warranty ending.
  project_payment_due: { title: "Payment due", channelId: CHANNELS.REMINDERS },
  amc_renewal_due: { title: "AMC renewal due", channelId: CHANNELS.REMINDERS },
  warranty_ending: { title: "Warranty ending", channelId: CHANNELS.REMINDERS },
};

export function presentationFor(type) {
  return PRESENTATION[type] || { title: "Smartrays", channelId: CHANNELS.GENERAL };
}
