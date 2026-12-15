import dayjs from "dayjs";
import { can } from "../../../utils/permission.utils";
import { LEAD_STATUSES, LEAD_STATUS_LABELS } from "../../lead/constants/lead.constants";
import { CUSTOMER_STATUSES, CUSTOMER_STATUS_LABELS } from "../../customer/constants/customer.constants";

const DAY = "YYYY-MM-DD";
const options = (values, labels) => values.map((value) => ({ value, label: labels[value] }));

const STATUS = {
  lead: options(LEAD_STATUSES, LEAD_STATUS_LABELS),
  customer: options(CUSTOMER_STATUSES, CUSTOMER_STATUS_LABELS),
  project: [
    { value: "active", label: "Ongoing" },
    { value: "paused", label: "Paused" },
    { value: "completed", label: "Completed" },
  ],
  claim: [
    { value: "pending", label: "Waiting for approval" },
    { value: "approved", label: "Approved" },
    { value: "rejected", label: "Rejected" },
  ],
  amc: [
    { value: "active", label: "Active" },
    { value: "expired", label: "Ended" },
  ],
  complaint: [
    { value: "unassigned", label: "Unassigned" },
    { value: "assigned", label: "Assigned" },
    { value: "resolved", label: "Resolved" },
  ],
};

const ZIP = [{ value: "zip", label: "Zip of PDFs" }];

const withRange = ({ range }) => (range ? { from: range[0].format(DAY), to: range[1].format(DAY) } : {});
const withStatus = ({ status }) => (status ? { status } : {});
const payPeriod = ({ month }) => ({ month: month.month() + 1, year: month.year() });

/** The widest list this person may see, per module (own / team / all). */
function widest(user, module) {
  if (can(user, module, "view_all")) return "all";
  if (can(user, module, "view_team")) return "team";
  return can(user, module, "view") ? "own" : null;
}

const SCOPES = [
  { value: "own", label: "My own", action: "view" },
  { value: "team", label: "My team", action: "view_team" },
  { value: "all", label: "Everyone", action: "view_all" },
];

/**
 * Every report on Reports → Export (owner, 15 Dec 2026), in the order people
 * look for them. `show` is the same rule as the report's own page and as the
 * server's (backend report.service.js / listReports.js), so the list offers
 * nothing that would be refused. `fields` are the filters drawn on the line;
 * `filters` turns their values into what the server takes.
 */
export const EXPORT_REPORTS = [
  { value: "leads", label: "Leads", show: (user) => can(user, "leads", "view"), fields: ["status"], statuses: STATUS.lead, filters: withStatus },
  {
    value: "leadDetail",
    label: "Lead detailed report",
    prefix: "lead-detailed",
    show: (user) => can(user, "leads", "view"),
    fields: ["range", "status"],
    statuses: STATUS.lead,
    filters: (values) => ({ ...withRange(values), ...withStatus(values) }),
  },
  { value: "customers", label: "Customers", show: (user) => can(user, "customers", "view"), fields: ["status"], statuses: STATUS.customer, filters: withStatus },
  {
    value: "projects",
    label: "Projects",
    // Project money is for money people and whoever runs projects (audit 15 Dec 2026).
    show: (user) => can(user, "projects", "view") && (can(user, "payments", "view") || can(user, "projects", "create")),
    fields: ["status"],
    statuses: STATUS.project,
    filters: withStatus,
  },
  { value: "payments", label: "Payments", show: (user) => can(user, "payments", "view"), fields: ["range"], filters: withRange },
  {
    value: "moneyInOut",
    label: "Money In vs Out",
    prefix: "money-in-vs-out",
    show: (user) => can(user, "expenses", "view_all") && can(user, "payments", "view"),
    fields: ["range"],
    filters: withRange,
  },
  {
    value: "claims",
    module: "expenses",
    label: "Claims",
    show: (user) => Boolean(widest(user, "expenses")),
    fields: ["range", "status"],
    statuses: STATUS.claim,
    filters: (values, user) => ({ scope: widest(user, "expenses"), kind: "claim", ...withRange(values), ...withStatus(values) }),
  },
  {
    value: "expenses",
    label: "All expenses",
    show: (user) => can(user, "expenses", "view_all"),
    fields: ["range"],
    filters: (values) => ({ scope: "all", ...withRange(values) }),
  },
  { value: "amc", label: "AMC", show: (user) => can(user, "amc", "view"), fields: ["status"], statuses: STATUS.amc, filters: withStatus },
  {
    value: "complaints",
    label: "Complaints",
    show: (user) => can(user, "complaints", "view_all") || can(user, "complaints", "assign"),
    fields: ["range", "status"],
    statuses: STATUS.complaint,
    filters: (values) => ({ ...withRange(values), ...(values.status ? { filter: values.status } : {}) }),
  },
  {
    value: "visits",
    label: "Site visits",
    prefix: "site-visits",
    show: (user) => can(user, "services", "view"),
    fields: ["range"],
    startsWith: "thisMonth",
    filters: withRange,
  },
  {
    value: "attendance",
    label: "Attendance",
    show: (user) => can(user, "attendance", "view_team") || can(user, "attendance", "view_all"),
    fields: ["by"],
    filters: ({ by, month, day, range }) => {
      if (by === "month") return { scope: "month", month: month.format("YYYY-MM") };
      if (by === "day") return { scope: "day", date: day.format(DAY) };
      return withRange({ range });
    },
  },
  {
    value: "leave",
    label: "Leave",
    show: (user) => Boolean(widest(user, "leave")),
    fields: ["scope"],
    scopes: (user) => SCOPES.filter(({ action }) => can(user, "leave", action)).map(({ value, label }) => ({ value, label })),
    filters: ({ scope }, user) => ({ scope: scope || widest(user, "leave") }),
  },
  {
    value: "transport",
    label: "Travel Logs",
    show: (user) => can(user, "travelLogs", "view_team") || can(user, "travelLogs", "view_all"),
    fields: ["range"],
    filters: withRange,
  },
  // Everyone's pay needs payroll.run; payroll.view is a person's own months.
  { value: "payrollRun", label: "Payroll", prefix: "payroll", show: (user) => can(user, "payroll", "run"), fields: ["month"], startsWith: "lastMonth", filters: payPeriod },
  { value: "payslips", label: "Payslips", show: (user) => can(user, "payroll", "run"), fields: ["month"], startsWith: "lastMonth", formats: ZIP, filters: payPeriod },
  {
    value: "payroll",
    label: "My payroll",
    prefix: "my-payroll",
    show: (user) => can(user, "payroll", "view") && user.role !== "admin",
    fields: [],
    filters: () => ({ scope: "own" }),
  },
];

/** The values a report starts with: pay is for the month that ended, the rest for this one. */
export function startingValues(report, now = dayjs()) {
  return {
    by: "month",
    day: now,
    month: report?.startsWith === "lastMonth" ? now.subtract(1, "month").startOf("month") : now,
    range: report?.startsWith === "thisMonth" ? [now.startOf("month"), now.endOf("month")] : null,
    scope: undefined,
    status: undefined,
  };
}
