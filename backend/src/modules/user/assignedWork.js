import Service from "../service/service.model.js";
import Visit from "../visit/visit.model.js";
import Ticket from "../ticket/ticket.model.js";
import Project from "../project/project.model.js";
import AMC from "../amc/amc.model.js";
import Lead from "../lead/lead.model.js";
import DeviceToken from "../notification/deviceToken.model.js";
import PushSubscription from "../notification/pushSubscription.model.js";

/**
 * What is assigned to me (18 Dec 2026), one number per kind of work. The web
 * menu shows a module to someone without its permission when they have work
 * in it, and the app's My Work asks for those lists. Counts every record
 * assigned to the person (any status): "you have work here", not a to-do.
 */
export async function countAssignedTo(user) {
  const me = user._id;
  const myServiceIds = await Service.distinct("_id", { assignedToId: me });
  const [visits, complaints, projects, amc, leads] = await Promise.all([
    Visit.countDocuments({ serviceId: { $in: myServiceIds } }),
    Ticket.countDocuments({ source: "complaint_link", assignedToId: me }),
    Project.countDocuments({ $or: [{ projectManagerId: me }, { teamMemberIds: me }, { salesPersonId: me }] }),
    AMC.countDocuments({ $or: [{ cleaningStaffIds: me }, { "servicesIncluded.staffId": me }] }),
    Lead.countDocuments({ ownerId: me, isDeleted: { $ne: true } }),
  ]);
  return { services: myServiceIds.length - visits, visits, complaints, projects, amc, leads };
}

/**
 * Whose app notifications are off (admin view of the Users list): no phone
 * that allows notifications and no browser subscription — a push has nowhere
 * to go, though the bell still works. A phone that has not said yet (null)
 * counts as on, as the push service still sends to it.
 */
export async function notificationsOffFor(userIds) {
  const [phones, browsers] = await Promise.all([
    DeviceToken.distinct("userId", { userId: { $in: userIds }, isActive: true, notificationsAllowed: { $ne: false } }),
    PushSubscription.distinct("userId", { userId: { $in: userIds }, isActive: true }),
  ]);
  const reachable = new Set([...phones, ...browsers].map(String));
  return new Set(userIds.map(String).filter((id) => !reachable.has(id)));
}
