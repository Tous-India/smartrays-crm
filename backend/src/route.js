import { Router } from "express";
import authRouter from "./modules/auth/auth.routes.js";
import mobileAuthRouter from "./modules/auth/mobileAuth.routes.js";
import leadRouter, { leadSourceRouter } from "./modules/lead/lead.routes.js";
import locationRouter from "./modules/location/location.routes.js";
import permissionRouter, { userPermissionRouter } from "./modules/permission/permission.routes.js";
import userRouter from "./modules/user/user.routes.js";
import attendanceRouter from "./modules/attendance/attendance.routes.js";
import customerRouter from "./modules/customer/customer.routes.js";
import projectRouter from "./modules/project/project.routes.js";
import leaveRouter from "./modules/leave/leave.routes.js";
import travelLogRouter from "./modules/transport/travelLog.routes.js";
import payrollRouter from "./modules/payroll/payroll.routes.js";
import ticketRouter from "./modules/ticket/ticket.routes.js";
import paymentRouter from "./modules/payment/payment.routes.js";
import amcRouter from "./modules/amc/amc.routes.js";
import reportRouter from "./modules/report/report.routes.js";
import notificationRouter from "./modules/notification/notification.routes.js";
import teamRouter, { teamTypeRouter } from "./modules/team/team.routes.js";
import serviceRouter from "./modules/service/service.routes.js";
import publicComplaintRouter from "./modules/ticket/publicComplaint.routes.js";
import complaintRouter from "./modules/ticket/complaint.routes.js";
import visitRouter from "./modules/visit/visit.routes.js";
import expenseRouter from "./modules/expense/expense.routes.js";
import siteSurveyRouter from "./modules/siteSurvey/siteSurvey.routes.js";
import orgOptionRouter from "./modules/orgOption/orgOption.routes.js";
import auditRouter from "./modules/audit/audit.routes.js";

const router = Router();

// The mobile app's auth transport (mobile-backend-plan.md §1) — a sibling
// router, mounted first so `/auth/mobile/*` never enters the web router.
router.use("/auth/mobile", mobileAuthRouter);
router.use("/auth", authRouter);
router.use("/leads", leadRouter);
router.use("/lead-sources", leadSourceRouter);
router.use("/location", locationRouter);
router.use("/permissions", permissionRouter);
router.use("/attendance", attendanceRouter);
router.use("/customers", customerRouter);
router.use("/projects", projectRouter);
router.use("/leave", leaveRouter);
router.use("/travel-logs", travelLogRouter);
router.use("/payroll", payrollRouter);
// Services (§7.72) — internal work items; supersedes the `/tasks` routes removed 2026-07-29.
router.use("/services", serviceRouter);
// Verified site visits (2026-10-22) — built on Services.
router.use("/visits", visitRouter);
// Site surveys (11 Dec 2026) — on a lead or a customer, after a visit.
router.use("/site-surveys", siteSurveyRouter);
router.use("/tickets", ticketRouter);
// Customer complaints, staff side (2026-10-23).
router.use("/complaints", complaintRouter);
// Public, no login — the complaint form and its status page (2026-10-23).
router.use("/public/complaints", publicComplaintRouter);
router.use("/payments", paymentRouter);
router.use("/expenses", expenseRouter);
router.use("/amc", amcRouter);
router.use("/reports", reportRouter);
router.use("/notifications", notificationRouter);
router.use("/teams", teamRouter);
router.use("/team-types", teamTypeRouter);
// Designations and departments (2026-12-14): built-ins in code + the admin's additions.
router.use("/org-options", orgOptionRouter);
// Audit log (14 Dec 2026) — who created / edited / deleted what; admin only.
router.use("/audit-log", auditRouter);
// Two routers share the "/users" prefix: userRouter owns the core identity
// endpoints (list/get/update/deactivate/manager), userPermissionRouter (from
// the permission module) owns the nested "/:id/permissions" sub-resource.
// Their route sets don't overlap, so mounting order doesn't matter here.
router.use("/users", userRouter);
router.use("/users", userPermissionRouter);

export default router;
