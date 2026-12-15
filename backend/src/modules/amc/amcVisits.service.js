import Service from "../service/service.model.js";
import User from "../user/user.model.js";
import ReminderLog from "./reminderLog.model.js";
import { getAmcSettings } from "./amcSettings.model.js";
import { amcServiceLabel, includedServices } from "./amcServices.js";
import { claimFor, visitDueDates } from "./amcReminders.service.js";

const indiaDay = (date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(date));

/**
 * One AMC's visits, grouped by service (owner, 15 Dec 2026): what was done,
 * what is due, and the planned dates still to come. The caller has already
 * checked that `amc` (a plain object) is in the user's scope.
 *
 * A visit is a Service with this `amcId`. Cleanings made before that field
 * existed are found through the daily run's own log (ReminderLog.serviceIds).
 * Planned dates come from the same arithmetic the daily run uses, minus the
 * ones it has already made.
 */
export async function buildVisitHistory(amc, now = new Date()) {
  const logs = await ReminderLog.find({ kind: { $in: ["amc_cleaning", "amc_service"] }, entityId: amc._id }).lean();
  const [made, settings] = await Promise.all([
    Service.find({ $or: [{ amcId: amc._id }, { _id: { $in: logs.flatMap((log) => log.serviceIds || []) } }] })
      .select("_id serviceType status dueDate completedAt assignedToId createdAt")
      .lean(),
    getAmcSettings(),
  ]);

  const included = includedServices(amc);
  const staffIds = [
    ...made.map((service) => service.assignedToId),
    ...(amc.cleaningStaffIds || []),
    ...included.map((item) => item.staffId).filter(Boolean),
  ];
  const people = new Map((await User.find({ _id: { $in: staffIds } }).select("_id name isActive").lean()).map((person) => [String(person._id), person]));
  const person = (id) => ({ _id: id, name: people.get(String(id))?.name ?? null });

  const claimed = new Set(logs.map((log) => `${log.kind}|${log.key}`));
  const today = indiaDay(now);

  const madeVisits = (type) =>
    made
      .filter((service) => (service.serviceType || "panel_cleaning") === type)
      .map((service) => ({
        serviceId: service._id,
        date: service.dueDate ?? service.createdAt,
        staff: [person(service.assignedToId)],
        status: service.status === "completed" ? "completed" : service.dueDate && indiaDay(service.dueDate) < today ? "overdue" : "todo",
        completedAt: service.completedAt ?? null,
      }));

  const plannedVisits = (item) => {
    if (amc.status !== "active") return [];
    // The same choice of staff the daily run makes.
    const own = item.staffId && people.get(String(item.staffId))?.isActive ? [item.staffId] : amc.cleaningStaffIds || [];
    return visitDueDates(amc.startDate, amc.renewalDate, item.visitsPerYear)
      .filter((due) => {
        const { kind, key } = claimFor(item.type, due);
        return indiaDay(due) >= today && !claimed.has(`${kind}|${key}`);
      })
      .map((due) => ({ serviceId: null, date: due, staff: own.map(person), status: "planned", completedAt: null }));
  };

  const group = (item, isIncluded) => ({
    type: item.type,
    label: amcServiceLabel(item),
    included: isIncluded,
    visitsPerYear: isIncluded ? (item.visitsPerYear ?? null) : null,
    visits: [...madeVisits(item.type), ...(isIncluded ? plannedVisits(item) : [])].sort((a, b) => new Date(a.date) - new Date(b.date)),
  });

  // Visits of a service that was later taken off the AMC are still history.
  const includedTypes = new Set(included.map((item) => item.type));
  const removedTypes = [...new Set(made.map((service) => service.serviceType || "panel_cleaning"))].filter((type) => !includedTypes.has(type));

  return {
    amcId: amc._id,
    autoSchedule: settings.autoScheduleCleaning,
    services: [...included.map((item) => group(item, true)), ...removedTypes.map((type) => group({ type }, false))],
  };
}
