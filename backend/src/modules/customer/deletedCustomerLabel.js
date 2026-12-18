import Customer from "./customer.model.js";
import { ANY_DELETE_STATE } from "../../utils/softDelete.plugin.js";

/**
 * A customer that was deleted (soft, restorable) still has projects,
 * payments and visits pointing at it (owner, 18 Dec 2026: 16 test customers
 * deleted on live). Those records keep opening, and say so: the name is
 * followed by "(Customer deleted)". Done on the server so the web and every
 * installed app version show it without a change of their own.
 */
export const DELETED_SUFFIX = " (Customer deleted)";

export function deletedCustomerName(customer) {
  if (!customer) return "Customer deleted";
  return `${customer.companyName || "Customer"}${DELETED_SUFFIX}`;
}

/** Populate option that also finds deleted customers (the plugin hides them otherwise). */
export const INCLUDE_DELETED_CUSTOMER = { path: "customerId", select: "companyName isDeleted", match: { isDeleted: ANY_DELETE_STATE } };

/** `customerId` as populated with INCLUDE_DELETED_CUSTOMER → `{ _id, companyName }`, the name marked when deleted. */
export function labelPopulatedCustomer(record) {
  const customer = record?.customerId;
  if (!customer || typeof customer !== "object" || !customer._id) return record;
  const { isDeleted, ...rest } = customer;
  return { ...record, customerId: isDeleted ? { ...rest, companyName: deletedCustomerName(customer), isDeleted: true } : rest };
}

/** Names for these customer ids, deleted ones included and marked. */
export async function customerNamesById(customerIds) {
  const ids = [...new Set(customerIds.filter(Boolean).map(String))];
  if (ids.length === 0) return new Map();
  const customers = await Customer.find({ _id: { $in: ids }, isDeleted: ANY_DELETE_STATE }).select("companyName isDeleted").lean();
  const names = new Map(customers.map((customer) => [String(customer._id), customer.isDeleted ? deletedCustomerName(customer) : customer.companyName]));
  ids.forEach((id) => names.has(id) || names.set(id, "Customer deleted"));
  return names;
}
