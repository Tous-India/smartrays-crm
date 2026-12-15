import ApiError from "../../utils/ApiError.js";
import { validateReportQuery as validateAttendanceReportQuery } from "../attendance/attendance.validation.js";
import { validateReportQuery as validateTransportReportQuery } from "../transport/travelLog.validation.js";
import { validateScopeQuery as validateLeaveScopeQuery } from "../leave/leave.validation.js";
import { validateListQuery as validatePayrollListQuery } from "../payroll/payroll.validation.js";
import { LEAD_STATUSES } from "../lead/lead.model.js";
import { CUSTOMER_STATUSES } from "../customer/customer.model.js";
import { validateListQuery as validateExpenseListQuery } from "../expense/expense.validation.js";
import { readLeadDetailFilters } from "./leadDetail.service.js";
import { AMC_STATUSES } from "../amc/amc.model.js";
import { COMPLAINT_INTAKE_SOURCES } from "../ticket/ticket.model.js";

// The exact six values §7.11 names — attendance, leave, payroll, transport
// (TravelLog's module key, matching its folder name), leads, customers.
// `payrollRun` (§7.58) was added to `MODULE_HANDLERS` in 6306ee7 but to
// NEITHER of this file's two lists, so every run-scoped export 400d in the
// validator. Adding it here alone then produced a 500 —
// `FILTER_VALIDATORS[module] is not a function` — because a module has to
// appear in THREE places to work: the handler map in report.service.js, the
// allowlist below, and `FILTER_VALIDATORS`. Missing any one fails differently,
// and neither failure names the list that was missed.
const SUPPORTED_MODULES = [
  "attendance",
  "leave",
  "payroll",
  "payrollRun",
  "transport",
  "leads",
  "customers",
  "expenses",
  "moneyInOut",
  // Lead detailed report (11 Dec 2026) - leadDetail.service.js.
  "leadDetail",
  // Projects with their money (audit 15 Dec 2026) - report.service.js.
  "projects",
  // The rest of the owner's list (15 Dec 2026) - listReports.js.
  "payments",
  "amc",
  "complaints",
  "visits",
  "payslips",
];
const SUPPORTED_FORMATS = ["pdf", "xlsx"];
// A month of payslips is many PDFs, so it is a zip and nothing else.
const PAYSLIP_FORMATS = ["zip"];

const noop = () => {};

const isDay = (value) => /^\d{4}-\d{2}-\d{2}$/.test(String(value)) && !Number.isNaN(Date.parse(value));

function checkRange({ from, to }) {
  if ((from && !isDay(from)) || (to && !isDay(to))) {
    throw new ApiError(400, "from and to must be dates (YYYY-MM-DD)");
  }
  if (from && to && from > to) {
    throw new ApiError(400, "from must be on or before to");
  }
}

function checkOneOf(name, value, allowed) {
  if (value && !allowed.includes(value)) {
    throw new ApiError(400, `filters.${name} must be one of: ${allowed.join(", ")}`);
  }
}

/** A pay run or its payslips are named by their period, so both parts are required. */
function checkPayPeriod(filters) {
  const month = Number(filters.month);

  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new ApiError(400, "filters.month must be a whole number between 1 and 12");
  }

  if (!filters.year || !Number.isInteger(Number(filters.year))) {
    throw new ApiError(400, "filters.year is required");
  }
}

/**
 * Per-module `filters` shape checks. Each of these reuses the SAME validator
 * function already guarding that module's own list/report query params,
 * called as a plain function against a `{ query: filters }` stand-in — the
 * same "call the existing middleware directly rather than duplicate its
 * checks" pattern amc.validation.js already uses for
 * `customer.validation.js#validateCreateCustomerInput`. attendance/transport
 * reuse their own `validateReportQuery` (the exact validator their
 * now-migrated `/report` endpoints always used); leave/payroll reuse the
 * scope/list-query validators their normal list endpoints use. leads/
 * customers have no dedicated query-validator middleware of their own to
 * reuse (their list endpoints run unvalidated today), so their status filter
 * is checked directly against each model's own exported status enum — the
 * same source `lead.validation.js`/`customer.validation.js` reuse for their
 * body validators — rather than inventing a parallel hardcoded list.
 */
const FILTER_VALIDATORS = {
  attendance: (filters) => {
    if (!filters.scope) {
      validateAttendanceReportQuery({ query: filters }, null, noop);
      return;
    }
    checkOneOf("scope", filters.scope, ["day", "month"]);
    if (filters.scope === "day" && !isDay(filters.date)) {
      throw new ApiError(400, "Pick a day for the attendance report.");
    }
    if (filters.scope === "month" && !/^\d{4}-(0[1-9]|1[0-2])$/.test(String(filters.month))) {
      throw new ApiError(400, "Pick a month for the attendance report.");
    }
  },
  payments: checkRange,
  visits: checkRange,
  amc: (filters) => checkOneOf("status", filters.status, AMC_STATUSES),
  complaints: (filters) => {
    checkRange(filters);
    checkOneOf("filter", filters.filter, ["unassigned", "assigned", "resolved"]);
    checkOneOf("source", filters.source, [...COMPLAINT_INTAKE_SOURCES, "none"]);
  },
  payslips: checkPayPeriod,
  transport: (filters) => validateTransportReportQuery({ query: filters }, null, noop),
  leave: (filters) => validateLeaveScopeQuery({ query: filters }, null, noop),
  payroll: (filters) => validatePayrollListQuery({ query: filters }, null, noop),
  leads: (filters) => {
    if (filters.status && !LEAD_STATUSES.includes(filters.status)) {
      throw new ApiError(400, `filters.status must be one of: ${LEAD_STATUSES.join(", ")}`);
    }
  },
  customers: (filters) => {
    if (filters.status && !CUSTOMER_STATUSES.includes(filters.status)) {
      throw new ApiError(400, `filters.status must be one of: ${CUSTOMER_STATUSES.join(", ")}`);
    }
  },
  expenses: (filters) => validateExpenseListQuery({ query: filters }, null, noop),
  moneyInOut: (filters) => validateExpenseListQuery({ query: filters }, null, noop),
  leadDetail: (filters) => readLeadDetailFilters(filters),
  projects: (filters) => {
    if (filters.status && !["all", "ongoing", "active", "paused", "completed"].includes(filters.status)) {
      throw new ApiError(400, "filters.status must be one of: all, ongoing, active, paused, completed");
    }
  },
  // Unlike the sibling `payroll` module, whose `?month=` is an optional
  // narrowing of a list.
  payrollRun: checkPayPeriod,
};

export function validateGenerateReportInput(req, res, next) {
  const { module, format, filters } = req.body;

  if (!module || !SUPPORTED_MODULES.includes(module)) {
    throw new ApiError(400, `module must be one of: ${SUPPORTED_MODULES.join(", ")}`);
  }

  const formats = module === "payslips" ? PAYSLIP_FORMATS : SUPPORTED_FORMATS;

  if (format !== undefined && !formats.includes(format)) {
    throw new ApiError(400, `format must be one of: ${formats.join(", ")}`);
  }

  if (filters !== undefined && (typeof filters !== "object" || Array.isArray(filters))) {
    throw new ApiError(400, "filters must be an object");
  }

  FILTER_VALIDATORS[module](filters || {});

  next();
}
