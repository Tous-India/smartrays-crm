/** Screen names — the one place a navigate() target is spelled out. */
export const SCREENS = {
  LOGIN: "Login",
  TWO_FACTOR: "TwoFactor",
  // The signed-in root: the tab bar, and the full-screen flows above it.
  MAIN_TABS: "MainTabs",
  CAPTURE: "Capture",
  // Site photo for a verified visit (2026-10-22) — full screen, like Capture.
  VISIT_PHOTO: "VisitPhoto",
  // A live-camera photo for a complaint (2026-10-23) — full screen too.
  COMPLAINT_PHOTO: "ComplaintPhoto",
  TRACKING_DISCLOSURE: "TrackingDisclosure",
  BATTERY_GUIDANCE: "BatteryGuidance",
  UNSUPPORTED_ROLE: "UnsupportedRole",
  // The tabs, and the screens inside each tab's own stack.
  HOME: "Home",
  SERVICES_TAB: "ServicesTab",
  SERVICES: "Services",
  SERVICE_DETAIL: "ServiceDetail",
  // Customer complaints (2026-10-22) — inside the Services (work) tab.
  COMPLAINTS: "Complaints",
  COMPLAINT_DETAIL: "ComplaintDetail",
  ASSIGN_COMPLAINT: "AssignComplaint",
  LEAVE_TAB: "LeaveTab",
  LEAVE: "Leave",
  APPLY_LEAVE: "ApplyLeave",
  ME_TAB: "MeTab",
  ME: "Me",
  ATTENDANCE_HISTORY: "AttendanceHistory",
  PAYSLIPS: "Payslips",
  // The manager's Team tab (app-plan.md §2) and the screens inside it.
  TEAM_TAB: "TeamTab",
  TEAM: "Team",
  TEAM_MEMBER_DAY: "TeamMemberDay",
  // A person's live status and their day as a timeline (2026-10-23).
  PERSON_DAY: "PersonDay",
  // The in-app notifications list (2026-10-23), above the tabs.
  NOTIFICATIONS: "Notifications",
  TEAM_SERVICE_DETAIL: "TeamServiceDetail",
  SERVICE_FORM: "ServiceForm",
  // Expenses (2026-12-07), inside the Me tab: my claims, and a new claim.
  MY_EXPENSES: "MyExpenses",
  CLAIM_EXPENSE: "ClaimExpense",
  // The tap-only employee app (2026-12-08): four tiles and big-picture flows.
  FIELD_HOME: "FieldHome",
  FIELD_CAPTURE: "FieldCapture",
  MY_WORK: "MyWork",
  JOB_PHOTO: "JobPhoto",
  // One job from the Work list, with Mark done (review 12 Dec).
  FIELD_JOB: "FieldJob",
  FIELD_LEAVE: "FieldLeave",
  QUICK_CLAIM: "QuickClaim",
  FIELD_ME: "FieldMe",
  // First-time setup, the setup check and the language, for every role.
  SETUP_WIZARD: "SetupWizard",
  SETUP_CHECK: "SetupCheck",
  LANGUAGE: "Language",
  // Leads and customers (2026-12-10, app redesign phase B).
  LEADS: "Leads",
  LEAD_DETAIL: "LeadDetail",
  ADD_LEAD: "AddLead",
  CUSTOMERS: "Customers",
  CUSTOMER_DETAIL: "CustomerDetail",
  // Customers and service on the phone (2026-12-11, app B3): edit a
  // customer, add or edit a contact, and the AMC contracts.
  CUSTOMER_EDIT: "CustomerEdit",
  CONTACT_FORM: "ContactForm",
  AMC_LIST: "AmcList",
  AMC_DETAIL: "AmcDetail",
  // A cleaning visit opened from an AMC — ServiceDetailScreen under its own
  // name in the role stack (as TEAM_SERVICE_DETAIL is in the Team tab).
  AMC_SERVICE_DETAIL: "AmcServiceDetail",
  // Site visits for a day, for the office (2026-12-10, redesign phase C).
  SITE_VISITS: "SiteVisits",
  SITE_VISIT_DETAIL: "SiteVisitDetail",
  // Money (2026-12-10, redesign phase D).
  PAYMENTS: "Payments",
  EXPENSES_OFFICE: "ExpensesOffice",
  MONEY: "Money",
  // Project money, read only (2026-12-11, owner Part 3).
  PROJECTS: "Projects",
  PROJECT_DETAIL: "ProjectDetail",
  // Money received or a project expense, entered from the phone (2026-12-11, B4).
  PROJECT_ENTRY: "ProjectEntry",
  // Attendance, leave, payroll and reports for the office (2026-12-10, phase E).
  ATTENDANCE_OFFICE: "AttendanceOffice",
  LEAVE_APPROVALS: "LeaveApprovals",
  PAYROLL_OFFICE: "PayrollOffice",
  PAYROLL_MONTH: "PayrollMonth",
  REPORTS: "Reports",
  // Site survey (2026-12-11): filled after a visit; also from a lead or customer.
  SITE_SURVEY: "SiteSurvey",
  // New complaint from the staff side (2026-12-11): admin and the Service department.
  NEW_COMPLAINT: "NewComplaint",
  // Leads, the rest of the web (2026-12-11, app parity B2): edit, convert, assign a visit.
  EDIT_LEAD: "EditLead",
  CONVERT_LEAD: "ConvertLead",
  ASSIGN_VISIT: "AssignVisit",
  // Bottom tabs per role (2026-12-11, redesign B1). Office app: Sales and
  // Money tabs, each a short list (hub) of the screens the person may open.
  SALES_TAB: "SalesTab",
  SALES_HUB: "SalesHub",
  MONEY_TAB: "MoneyTab",
  MONEY_HUB: "MoneyHub",
  // 2026-12-12 (app redesign v2): the office app's Work tab opens on a list of
  // the work screens (services, complaints, AMC, sales, office), in sections.
  WORK_HUB: "WorkHub",
  // Field app: FIELD_HOME (the role stack's first screen) is now the tab bar;
  // these are its tabs. The full-screen FIELD_LEAVE / FIELD_ME / MY_WORK /
  // LEADS stay in the stack, so every tile and notification still lands.
  FIELD_HOME_TAB: "FieldHomeTab",
  FIELD_LEAVE_TAB: "FieldLeaveTab",
  FIELD_ME_TAB: "FieldMeTab",
  FIELD_WORK_TAB: "FieldWorkTab",
  LEADS_TAB: "LeadsTab",
  FIELD_MONEY_TAB: "FieldMoneyTab",
  // The Messages tab (2026-12-12, app redesign v2): the notifications list, in the bar.
  MESSAGES_TAB: "MessagesTab",
  FIELD_MESSAGES_TAB: "FieldMessagesTab",
  // Team & HR (2026-12-11, app parity B5): a person's month, people, add a
  // person (admin), and My team for staff.
  MONTH_SHEET: "MonthSheet",
  USERS: "Users",
  USER_DETAIL: "UserDetail",
  ADD_USER: "AddUser",
  MY_TEAM: "MyTeam",
};

/** What the capture screen is for — its `mode` route param. */
export const CAPTURE_MODES = {
  CHECK_IN: "check-in",
  CHECK_OUT: "check-out",
};
