import cron from "node-cron";
import { runAmcDailyJobs } from "../modules/amc/amcReminders.service.js";

/**
 * AMC renewal + system warranty reminders and (when switched on) the AMC
 * visits — once a day at 09:30 server time on a normal, long-running
 * server. On Vercel this is NOT registered (server.js's VERCEL guard); there
 * Vercel Cron calls GET /api/v1/amc/reminders/run instead (vercel.json).
 * Running both is harmless: every send is recorded once in ReminderLog.
 */
export function registerAmcReminderCron() {
  cron.schedule("30 9 * * *", () => runAmcReminderJob());
}

export async function runAmcReminderJob(referenceDate = new Date()) {
  try {
    const result = await runAmcDailyJobs(referenceDate);
    console.log(
      `[amcReminderCron] ${result.amcReminders} AMC and ${result.warrantyReminders} warranty reminders, ${result.cleaningVisits} cleaning and ${result.otherVisits} other AMC visits`
    );
    return result;
  } catch (error) {
    console.error("[amcReminderCron] Failed:", error);
    return null;
  }
}
