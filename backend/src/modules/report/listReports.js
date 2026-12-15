import ApiError from "../../utils/ApiError.js";
import { buildZip } from "../../utils/zip.js";
import { can } from "../../helpers/permission.helper.js";
import { generateExcelReport, generatePdfReport } from "../../services/report.service.js";
import { listPayments } from "../payment/payment.service.js";
import Payment from "../payment/payment.model.js";
import { PAYMENT_MODE_LABELS } from "../expense/expense.constants.js";
import { listAMC } from "../amc/amc.service.js";
import { listComplaints, COMPLAINT_STATUS_LABELS, COMPLAINT_SOURCE_LABELS } from "../ticket/complaint.service.js";
import { listVisits } from "../visit/visit.service.js";
import Payroll from "../payroll/payroll.model.js";
import { generatePayslipPdf } from "../payroll/payroll.service.js";
import { indiaDay, indiaTime, rangeText } from "./report.format.js";

/**
 * The rest of the owner's report list (15 Dec 2026, item 10): payments, AMC,
 * complaints, site visits, and a month's payslips. Like every report in
 * report.service.js, each one is the module's own scoped list as a file, behind
 * the same permission as its page — so a download never shows more than the
 * screen does.
 *
 * `columns`: `xlsx` is the width in Excel characters, `pdf` the relative width
 * on paper; a column without one is left out of that format (A4 has no room
 * for every column, and the PDF font has no ₹).
 */
function render({ title, sheetName = title, subtitle, columns, rows }, format) {
  return format === "pdf"
    ? generatePdfReport({
        title,
        subtitle,
        columns: columns.filter((column) => column.pdf).map(({ header, key, pdf, wrap }) => ({ header, key, width: pdf, wrap })),
        rows,
      })
    : generateExcelReport({ sheetName, columns: columns.filter((column) => column.xlsx).map(({ header, key, xlsx }) => ({ header, key, width: xlsx })), rows });
}

const PAYMENT_COLUMNS = [
  { header: "Date", key: "date", xlsx: 14, pdf: 1.1 },
  { header: "Customer", key: "customer", xlsx: 28, pdf: 2 },
  { header: "Project", key: "project", xlsx: 26, pdf: 1.7 },
  { header: "Amount (₹)", key: "amount", xlsx: 14 },
  { header: "Amount", key: "amount", pdf: 1.1 },
  { header: "Mode", key: "mode", xlsx: 14, pdf: 1 },
  { header: "Paid by", key: "contact", xlsx: 20 },
  { header: "Collected by", key: "collectedBy", xlsx: 18, pdf: 1.2 },
  { header: "Recorded by", key: "recordedBy", xlsx: 18 },
  { header: "Notes", key: "notes", xlsx: 30 },
];

const AMC_STATUS_LABELS = { active: "Active", expired: "Ended" };
const AMC_COLUMNS = [
  { header: "Customer", key: "customer", xlsx: 28, pdf: 1.8 },
  { header: "Starts", key: "starts", xlsx: 14, pdf: 1 },
  { header: "Ends", key: "ends", xlsx: 14, pdf: 1 },
  { header: "Amount (₹)", key: "amount", xlsx: 14 },
  { header: "Amount", key: "amount", pdf: 0.8 },
  { header: "Status", key: "status", xlsx: 12, pdf: 0.8 },
  { header: "Services included", key: "services", xlsx: 60, pdf: 2.6, wrap: true },
  { header: "Staff", key: "staff", xlsx: 28, pdf: 1.4, wrap: true },
];

const COMPLAINT_COLUMNS = [
  { header: "No.", key: "number", xlsx: 8, pdf: 0.6 },
  { header: "Received", key: "received", xlsx: 14, pdf: 1.1 },
  { header: "Contact", key: "contact", xlsx: 20, pdf: 1.3 },
  { header: "Phone", key: "phone", xlsx: 16, pdf: 1.2 },
  { header: "Customer", key: "customer", xlsx: 24, pdf: 1.4 },
  { header: "Address", key: "address", xlsx: 32 },
  { header: "Complaint", key: "complaint", xlsx: 44, pdf: 2 },
  { header: "Status", key: "status", xlsx: 13, pdf: 1 },
  { header: "Priority", key: "priority", xlsx: 10 },
  { header: "Assigned to", key: "assignee", xlsx: 18, pdf: 1.2 },
  { header: "Visit date", key: "visitDate", xlsx: 14 },
  { header: "Source", key: "source", xlsx: 16 },
];

const VISIT_STATUS_LABELS = {
  not_started: "Not started",
  not_at_site: "Not at site",
  at_site: "At site",
  left_early: "Left early",
  verified: "Verified",
};
const VISIT_COLUMNS = [
  { header: "Date", key: "date", xlsx: 14, pdf: 1.1 },
  { header: "Assigned to", key: "assignee", xlsx: 20, pdf: 1.3 },
  { header: "Visit to", key: "target", xlsx: 26, pdf: 1.6 },
  { header: "Purpose", key: "purpose", xlsx: 24, pdf: 1.4 },
  { header: "Address", key: "address", xlsx: 34 },
  { header: "Result", key: "status", xlsx: 14, pdf: 1 },
  { header: "Arrived", key: "arrived", xlsx: 12, pdf: 0.9 },
  { header: "Done", key: "done", xlsx: 12, pdf: 0.9 },
  { header: "Minutes on site", key: "minutes", xlsx: 16, pdf: 0.8 },
  { header: "Photos", key: "photos", xlsx: 8 },
  { header: "Notes", key: "notes", xlsx: 34 },
];

function amcServicesText(services) {
  return services
    .map(({ label, visitsPerYear }) => {
      if (visitsPerYear == null) return label;
      return visitsPerYear === 0 ? `${label} (on call)` : `${label} (${visitsPerYear} a year)`;
    })
    .join(", ");
}

export const LIST_REPORT_HANDLERS = {
  payments: {
    canAccess: (user) => can(user, "payments", "view"),
    generateBuffer: async (filters, format) => {
      const { items } = await listPayments({ from: filters.from, to: filters.to });
      await Payment.populate(items, [
        { path: "customerId", select: "companyName" },
        { path: "projectId", select: "name" },
        { path: "collectedBy", select: "name" },
        { path: "recordedBy", select: "name" },
      ]);
      const rows = items.map((payment) => ({
        date: indiaDay(payment.date),
        customer: payment.manualClientName || payment.customerId?.companyName || "Deleted customer",
        project: payment.projectId?.name || null,
        amount: payment.amount,
        mode: PAYMENT_MODE_LABELS[payment.paymentMode] || null,
        contact: payment.contactName,
        collectedBy: payment.collectedBy?.name || null,
        recordedBy: payment.recordedBy?.name || null,
        notes: payment.notes,
      }));
      const total = items.reduce((sum, payment) => sum + payment.amount, 0);
      const subtitle = `${rangeText(filters) || "All dates"} | Total Rs ${total.toLocaleString("en-IN")}`;

      return render({ title: "Payments", subtitle, columns: PAYMENT_COLUMNS, rows }, format);
    },
  },
  amc: {
    canAccess: (user) => can(user, "amc", "view"),
    generateBuffer: async (filters, format, user) => {
      const records = await listAMC(user, { status: filters.status });
      const rows = records.map((amc) => ({
        customer: amc.customerName || "Deleted customer",
        starts: indiaDay(amc.startDate),
        ends: indiaDay(amc.renewalDate),
        amount: amc.amount,
        status: AMC_STATUS_LABELS[amc.status] || amc.status,
        services: amcServicesText(amc.servicesIncluded),
        staff: [...new Set([...amc.cleaningStaff, ...amc.servicesIncluded.map((item) => ({ name: item.staffName }))].map((person) => person.name).filter(Boolean))].join(", "),
      }));

      return render({ title: "AMC contracts", subtitle: AMC_STATUS_LABELS[filters.status], columns: AMC_COLUMNS, rows }, format);
    },
  },
  complaints: {
    // As the Complaints page: every staff member; listComplaints gives a
    // technician only what is assigned to them.
    canAccess: (user) => user.role !== "customer",
    generateBuffer: async (filters, format, user) => {
      const start = filters.from ? new Date(`${filters.from}T00:00:00+05:30`) : null;
      const end = filters.to ? new Date(`${filters.to}T23:59:59.999+05:30`) : null;
      const complaints = (await listComplaints({ filter: filters.filter, source: filters.source }, user)).filter(
        ({ createdAt }) => (!start || createdAt >= start) && (!end || createdAt <= end)
      );
      const rows = complaints.map((complaint) => ({
        number: complaint.number,
        received: indiaDay(complaint.createdAt),
        contact: complaint.contactName,
        phone: complaint.contactPhone,
        customer: complaint.customerName || complaint.companyName,
        address: complaint.address,
        complaint: complaint.description,
        status: COMPLAINT_STATUS_LABELS[complaint.status] || complaint.status,
        priority: complaint.priority,
        assignee: complaint.assigneeName,
        visitDate: complaint.visitDate ? indiaDay(complaint.visitDate) : null,
        source: COMPLAINT_SOURCE_LABELS[complaint.complaintSource] || null,
      }));

      return render({ title: "Complaints", subtitle: rangeText(filters), columns: COMPLAINT_COLUMNS, rows }, format);
    },
  },
  visits: {
    canAccess: (user) => can(user, "services", "view"),
    generateBuffer: async (filters, format, user) => {
      const visits = await listVisits({ from: filters.from, to: filters.to }, user);
      const rows = visits.map((visit) => ({
        date: indiaDay(visit.dueDate),
        assignee: visit.assignee.name || "[Deleted User]",
        target: visit.kind === "lead" ? `${visit.target.name || "—"} (lead)` : visit.target.name || "Deleted customer",
        purpose: visit.purpose,
        address: visit.siteAddress,
        status: VISIT_STATUS_LABELS[visit.status] || visit.status,
        arrived: indiaTime(visit.arrival?.at),
        done: indiaTime(visit.completion?.at),
        minutes: visit.minutesOnSite,
        photos: visit.photoCount,
        notes: visit.notes,
      }));

      return render({ title: "Site visits", subtitle: rangeText(filters), columns: VISIT_COLUMNS, rows }, format);
    },
  },
  /**
   * The month's payslips as one zip. `payroll.run` for the same reason as the
   * pay run: it is everyone's pay. Only approved or paid records — a draft has
   * no payslip (generatePayslipPdf refuses it).
   */
  payslips: {
    canAccess: (user) => can(user, "payroll", "run"),
    generateBuffer: async (filters, format, user) => {
      const month = Number(filters.month);
      const year = Number(filters.year);
      const records = (await Payroll.find({ month, year, status: { $in: ["approved", "paid"] } }).populate("employeeId", "name"))
        .filter((record) => record.employeeId)
        .sort((a, b) => a.employeeId.name.localeCompare(b.employeeId.name));

      if (records.length === 0) {
        throw new ApiError(404, "No approved payslips for this month yet.");
      }

      const period = `${year}-${String(month).padStart(2, "0")}`;
      const files = [];
      for (const record of records) {
        files.push({ name: `${record.employeeId.name} - payslip ${period}.pdf`, data: await generatePayslipPdf(record._id, user) });
      }
      return buildZip(files);
    },
  },
};
