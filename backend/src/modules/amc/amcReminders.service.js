import AMC from "./amc.model.js";
import ReminderLog from "./reminderLog.model.js";
import { getAmcSettings } from "./amcSettings.model.js";
import Customer from "../customer/customer.model.js";
import User from "../user/user.model.js";
import Service from "../service/service.model.js";
import { createNotification } from "../notification/notification.service.js";

/**
 * Daily AMC + warranty jobs (owner, 2026-12-11). Run once a day by Vercel Cron
 * (GET /api/v1/amc/reminders/run, vercel.json) and by node-cron on a normal
 * server (cron/amcReminderCron.js). Safe to run any number of times: every
 * send is claimed in ReminderLog first (unique index), so each reminder goes
 * out once.
 *
 * 1. AMC renewal — an ACTIVE AMC whose end date (`renewalDate`) is 30 days
 *    away or less (and not yet past): every active admin is told, in-app +
 *    push (createNotification does both).
 * 2. System warranty — a customer with a commissioning date and a system
 *    warranty in years: end = commissioning date + years (computed here,
 *    never stored). 30 days or less before that end: every active admin.
 *    Customers are only READ here — nothing is ever written to them.
 * 3. Cleaning visits — only when the admin has turned auto-scheduling ON
 *    (default OFF). For each active AMC with cleanings per year and cleaning
 *    staff, the visits are spread evenly from the start date; a visit due in
 *    the next CLEANING_LEAD_DAYS becomes a Service for each cleaning staff
 *    member, who gets a notification + push.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
export const REMINDER_DAYS_BEFORE = 30;
export const CLEANING_LEAD_DAYS = 7;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "5 Jan 2027", as the date reads in India. */
export function indiaDate(date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type) => Number(parts.find((part) => part.type === type).value);
  return `${get("day")} ${MONTHS[get("month") - 1]} ${get("year")}`;
}

function addMonths(date, months) {
  const next = new Date(date);
  next.setUTCMonth(next.getUTCMonth() + months);
  return next;
}

/**
 * Commissioning date + whole years, by the calendar (a 29 Feb start lands on
 * 1 Mar in a non-leap year, the same as JavaScript's own date arithmetic).
 * Null when either part is missing.
 */
export function systemWarrantyEnd(commissioningDate, years) {
  if (!commissioningDate || years === null || years === undefined || !Number.isFinite(Number(years)) || Number(years) <= 0) {
    return null;
  }
  return addMonths(new Date(commissioningDate), Number(years) * 12);
}

/**
 * Due dates of the cleaning visits in one AMC term: `perYear` visits a year,
 * evenly spaced from the start date, stopping before the end date. Whole
 * months when 12 divides evenly (4 a year → every 3 months), otherwise days.
 */
export function cleaningDueDates(startDate, endDate, perYear) {
  const count = Number(perYear);
  if (!startDate || !endDate || !Number.isInteger(count) || count <= 0) return [];
  const start = new Date(startDate);
  const end = new Date(endDate);
  const dates = [];
  for (let index = 0; index < 52 * 10; index += 1) {
    const due = 12 % count === 0 ? addMonths(start, (12 / count) * index) : new Date(start.getTime() + Math.round((365 / count) * index) * DAY_MS);
    if (due >= end) break;
    dates.push(due);
  }
  return dates;
}

const dateKey = (date) => new Date(date).toISOString().slice(0, 10);
const daysLeft = (end, now) => Math.max(0, Math.ceil((end.getTime() - now.getTime()) / DAY_MS));

/** True only for the first caller to record this (kind, entity, key). */
async function claim(kind, entityId, key, extra = {}) {
  try {
    await ReminderLog.create({ kind, entityId, key, ...extra });
    return true;
  } catch (error) {
    if (error?.code === 11000) return false;
    throw error;
  }
}

async function activeAdmins() {
  return User.find({ isActive: true, role: "admin" }).select("_id name").lean();
}

async function sendToAll(users, type, message, relatedEntity) {
  for (const user of users) {
    await createNotification(user._id, type, message, relatedEntity);
  }
}

function inDays(count) {
  if (count === 0) return "today";
  if (count === 1) return "tomorrow";
  return `in ${count} days`;
}

/** AMC renewal reminders. Returns how many were sent. */
export async function sendAmcRenewalReminders(now = new Date(), admins = null) {
  const cutoff = new Date(now.getTime() + REMINDER_DAYS_BEFORE * DAY_MS);
  // A soft-deleted customer's AMC does not populate (the plugin hides the
  // customer) and gets no reminder — the customer is gone from the app (14 Dec 2026).
  const due = (
    await AMC.find({ status: "active", renewalDate: { $gte: now, $lte: cutoff } })
      .populate("customerId", "companyName")
      .lean()
  ).filter((amc) => amc.customerId);
  if (due.length === 0) return 0;

  const recipients = admins ?? (await activeAdmins());
  let sent = 0;
  for (const amc of due) {
    const end = new Date(amc.renewalDate);
    const recipientIds = recipients.map((admin) => admin._id);
    if (!(await claim("amc_renewal", amc._id, dateKey(end), { notifiedUserIds: recipientIds }))) continue;
    sent += 1;
    const name = amc.customerId?.companyName ?? "a customer";
    await sendToAll(
      recipients,
      "amc_renewal_due",
      `AMC for ${name} ends on ${indiaDate(end)} (${inDays(daysLeft(end, now))}). Please renew it.`,
      { module: "amc", id: amc._id }
    );
  }
  return sent;
}

/** System warranty reminders. Reads customers only. Returns how many were sent. */
export async function sendSystemWarrantyReminders(now = new Date(), admins = null) {
  const candidates = await Customer.find({
    commissioningDate: { $type: "date" },
    systemWarrantyYears: { $gt: 0 },
  })
    .select("_id companyName commissioningDate systemWarrantyYears")
    .lean();

  const cutoff = new Date(now.getTime() + REMINDER_DAYS_BEFORE * DAY_MS);
  const due = candidates
    .map((customer) => ({ customer, end: systemWarrantyEnd(customer.commissioningDate, customer.systemWarrantyYears) }))
    .filter(({ end }) => end && end >= now && end <= cutoff);
  if (due.length === 0) return 0;

  const recipients = admins ?? (await activeAdmins());
  let sent = 0;
  for (const { customer, end } of due) {
    const recipientIds = recipients.map((admin) => admin._id);
    if (!(await claim("system_warranty", customer._id, dateKey(end), { notifiedUserIds: recipientIds }))) continue;
    sent += 1;
    await sendToAll(
      recipients,
      "warranty_ending",
      `System warranty for ${customer.companyName} ends on ${indiaDate(end)} (${inDays(daysLeft(end, now))}).`,
      { module: "customers", id: customer._id }
    );
  }
  return sent;
}

/**
 * Auto-scheduled cleaning visits — does nothing unless the setting is ON.
 * Returns `{ enabled, visits, services }`.
 */
export async function scheduleAmcCleaningVisits(now = new Date()) {
  const settings = await getAmcSettings();
  if (!settings.autoScheduleCleaning) return { enabled: false, visits: 0, services: 0 };

  const windowEnd = new Date(now.getTime() + CLEANING_LEAD_DAYS * DAY_MS);
  const todayStart = new Date(now.getTime() - DAY_MS);
  const amcs = await AMC.find({
    status: "active",
    cleaningsPerYear: { $gt: 0 },
    "cleaningStaffIds.0": { $exists: true },
    startDate: { $lte: windowEnd },
    renewalDate: { $gt: now },
  })
    .populate("customerId", "companyName siteAddress")
    .lean()
    // No cleaning visits for a soft-deleted customer (14 Dec 2026).
    .then((rows) => rows.filter((amc) => amc.customerId));
  if (amcs.length === 0) return { enabled: true, visits: 0, services: 0 };

  // Who "created" the visits: the admin who turned the switch on, else any admin.
  const creatorId = settings.updatedBy ?? (await User.findOne({ isActive: true, role: "admin" }).select("_id").lean())?._id;
  if (!creatorId) return { enabled: true, visits: 0, services: 0 };

  let visits = 0;
  let services = 0;
  for (const amc of amcs) {
    const staff = await User.find({ _id: { $in: amc.cleaningStaffIds }, isActive: true, role: { $ne: "customer" } })
      .select("_id name")
      .lean();
    if (staff.length === 0) continue;

    const dueDates = cleaningDueDates(amc.startDate, amc.renewalDate, amc.cleaningsPerYear).filter(
      (due) => due >= todayStart && due <= windowEnd
    );
    const name = amc.customerId?.companyName ?? "Customer";
    const address = amc.customerId?.siteAddress ?? "";

    for (const due of dueDates) {
      if (!(await claim("amc_cleaning", amc._id, dateKey(due), { notifiedUserIds: staff.map((person) => person._id) }))) continue;
      visits += 1;
      const created = [];
      for (const person of staff) {
        const service = await Service.create({
          title: `Panel cleaning (AMC) — ${name}`,
          description: `AMC cleaning visit, scheduled automatically.${address ? ` Site: ${address}` : ""}`,
          assignedToId: person._id,
          createdById: creatorId,
          dueDate: due,
        });
        created.push(service._id);
        services += 1;
        await createNotification(
          person._id,
          "service_assigned",
          `AMC cleaning visit for ${name} on ${indiaDate(due)} has been added to your services.`,
          { module: "services", id: service._id }
        );
      }
      await ReminderLog.updateOne({ kind: "amc_cleaning", entityId: amc._id, key: dateKey(due) }, { $set: { serviceIds: created } });
    }
  }

  return { enabled: true, visits, services };
}

/** Everything the daily run does. */
export async function runAmcDailyJobs(now = new Date()) {
  const admins = await activeAdmins();
  const amcReminders = await sendAmcRenewalReminders(now, admins);
  const warrantyReminders = await sendSystemWarrantyReminders(now, admins);
  const cleaning = await scheduleAmcCleaningVisits(now);
  return { amcReminders, warrantyReminders, cleaningVisits: cleaning.visits, cleaningServices: cleaning.services, autoScheduleCleaning: cleaning.enabled };
}
