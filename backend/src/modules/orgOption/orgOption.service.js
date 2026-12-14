import ApiError from "../../utils/ApiError.js";
import OrgOption from "./orgOption.model.js";
import {
  BUILT_IN_DEPARTMENTS,
  BUILT_IN_DEPARTMENT_VALUES,
  BUILT_IN_DESIGNATIONS,
  MAX_OPTION_NAME_LENGTH,
  SUGGESTABLE_ROLES,
} from "./orgOption.constants.js";

function cleanName(name) {
  return typeof name === "string" ? name.trim().replace(/\s+/g, " ") : "";
}

function sameText(a, b) {
  return String(a).toLowerCase() === String(b).toLowerCase();
}

/** "Human Resources" → "human_resources" — the stored value of an added department. */
export function departmentValueFor(name) {
  return cleanName(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function assertName(name, what) {
  const cleaned = cleanName(name);
  if (!cleaned) {
    throw new ApiError(400, `${what} name is required`, [{ field: "name" }]);
  }
  if (cleaned.length > MAX_OPTION_NAME_LENGTH) {
    throw new ApiError(400, `${what} name must be at most ${MAX_OPTION_NAME_LENGTH} characters`, [{ field: "name" }]);
  }
  return cleaned;
}

/** Reads only — never creates the collection. */
async function addedOptions(kind) {
  return OrgOption.find({ kind }).sort({ label: 1 }).lean();
}

/**
 * GET /org-options — built-ins first (the owner's order), then the admin's
 * additions A–Z. `builtIn` lets the UI tell them apart.
 */
export async function listOrgOptions() {
  const [designations, departments] = await Promise.all([addedOptions("designation"), addedOptions("department")]);

  return {
    designations: [
      ...BUILT_IN_DESIGNATIONS.map((option) => ({ ...option, builtIn: true })),
      ...designations.map((option) => ({
        value: option.value,
        label: option.label,
        suggestedRole: option.suggestedRole || null,
        builtIn: false,
      })),
    ],
    departments: [
      ...BUILT_IN_DEPARTMENTS.map((option) => ({ ...option, builtIn: true })),
      ...departments.map((option) => ({ value: option.value, label: option.label, builtIn: false })),
    ],
  };
}

/** Admin only (route). The first call creates the collection. */
export async function addDesignation({ name, suggestedRole }, requestingUser) {
  const label = assertName(name, "Designation");

  if (suggestedRole !== undefined && suggestedRole !== null && suggestedRole !== "" && !SUGGESTABLE_ROLES.includes(suggestedRole)) {
    throw new ApiError(400, `Suggested role must be one of: ${SUGGESTABLE_ROLES.join(", ")}`, [{ field: "suggestedRole" }]);
  }

  const existing = await addedOptions("designation");
  if ([...BUILT_IN_DESIGNATIONS, ...existing].some((option) => sameText(option.label, label))) {
    throw new ApiError(409, `The designation "${label}" already exists`, [{ field: "name" }]);
  }

  const created = await OrgOption.create({
    kind: "designation",
    value: label,
    label,
    suggestedRole: suggestedRole || null,
    createdBy: requestingUser?._id || null,
  });

  return { value: created.value, label: created.label, suggestedRole: created.suggestedRole, builtIn: false };
}

/** Admin only (route). The first call creates the collection. */
export async function addDepartment({ name }, requestingUser) {
  const label = assertName(name, "Department");
  const value = departmentValueFor(label);

  if (!value) {
    throw new ApiError(400, "Department name must contain a letter or a number", [{ field: "name" }]);
  }

  const existing = await addedOptions("department");
  const taken = [...BUILT_IN_DEPARTMENTS, ...existing].some(
    (option) => sameText(option.label, label) || option.value === value
  );
  if (taken) {
    throw new ApiError(409, `The department "${label}" already exists`, [{ field: "name" }]);
  }

  const created = await OrgOption.create({ kind: "department", value, label, createdBy: requestingUser?._id || null });

  return { value: created.value, label: created.label, builtIn: false };
}

/**
 * A department on a user must be a built-in or one the admin added; null
 * (or undefined = not sent) clears / leaves it. Shared by create and update.
 */
export async function ensureValidDepartment(department) {
  if (department === undefined || department === null || department === "") {
    return;
  }

  if (typeof department === "string" && BUILT_IN_DEPARTMENT_VALUES.includes(department)) {
    return;
  }

  const added = typeof department === "string" ? await OrgOption.findOne({ kind: "department", value: department }).lean() : null;
  if (!added) {
    const all = (await listOrgOptions()).departments.map((option) => option.value);
    throw new ApiError(400, `Department must be one of: ${all.join(", ")}`, [{ field: "department" }]);
  }
}

/** { value: label } for every department — for exports and other server-side labels. */
export async function departmentLabelMap() {
  const { departments } = await listOrgOptions();
  return Object.fromEntries(departments.map((option) => [option.value, option.label]));
}
