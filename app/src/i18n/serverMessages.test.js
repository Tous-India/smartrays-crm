/**
 * Server messages in Hindi (2026-12-08). Reads the backend's own source:
 * every `new ApiError(status, "literal")` in the modules the app talks to
 * must have a Hindi entry, so a new backend message is a failing test here
 * rather than English on a Hindi phone.
 */
const fs = require("fs");
const path = require("path");
const { EXACT, PATTERNS, knownServerMessageInHindi, generalMessageForStatus, hindiDates } = require("./serverMessages");
const { setLanguageNow } = require("./index");
const { messageFromError } = require("../utils/apiError.utils");

const BACKEND = path.join(__dirname, "..", "..", "..", "backend", "src");

// The backend files whose messages can reach the app.
const APP_FILES = [
  "modules/auth/auth.service.js",
  "modules/auth/auth.validation.js",
  "modules/auth/mobileAuth.validation.js",
  "modules/auth/mobileSession.service.js",
  "modules/auth/twoFactor.service.js",
  "modules/attendance/attendance.service.js",
  "modules/attendance/attendance.validation.js",
  // Team & HR on the phone (2026-12-11, app parity B5): the admin's
  // attendance decisions, and adding / editing people.
  "modules/attendance/attendanceReview.service.js",
  "modules/user/user.validation.js",
  "modules/user/welcomeEmail.service.js",
  "modules/location/location.controller.js",
  "modules/location/location.service.js",
  "modules/location/location.validation.js",
  "modules/leave/leave.service.js",
  "modules/leave/leave.validation.js",
  "modules/service/service.service.js",
  "modules/service/service.validation.js",
  "modules/ticket/complaint.routes.js",
  "modules/ticket/complaint.service.js",
  "modules/visit/visit.controller.js",
  "modules/visit/visit.routes.js",
  "modules/visit/visit.service.js",
  "modules/siteSurvey/siteSurvey.routes.js",
  "modules/siteSurvey/siteSurvey.service.js",
  // A project receipt: its proof, method and reference (15 Dec 2026).
  "modules/payment/paymentProof.js",
  "modules/expense/expense.routes.js",
  "modules/expense/expense.service.js",
  "modules/expense/expense.validation.js",
  "modules/notification/notification.service.js",
  "modules/notification/notification.validation.js",
  "modules/payroll/payroll.controller.js",
  "modules/payroll/payroll.service.js",
  "modules/payroll/payroll.validation.js",
  "modules/team/team.service.js",
  "modules/user/user.service.js",
  "modules/permission/permission.service.js",
  "middlewares/authenticate.middleware.js",
  "middlewares/authorize.middleware.js",
  "middlewares/rateLimit.middleware.js",
];

// Skipped on purpose — the app never calls these, so their messages never
// reach a phone:
//   modules/ticket/publicComplaint.*      the customer's public web form
//   modules/ticket/complaintLink.service  admin: reset a customer's form link
//   modules/ticket/ticket.*               the old internal tickets (web only)
//   modules/transport/travelLog.*         travel logs (web only)
//   modules/payroll/payroll.routes.js     the payroll cron's token check
//   modules/team/team.validation.js       team editing (web only)
//   modules/permission/permission.validation.js  permission editing (web only)
//   middlewares/machineToken.middleware.js       cron tokens
const SKIPPED_FILES = 8;

// Messages built from a variable at the call site, found by hand.
const BY_HAND = [
  "Authentication required. Please log in.",
  "Invalid or expired session. Please log in again.",
  "Two-factor verification is not complete. Please sign in again.",
  "User no longer exists.",
  "Two-factor session missing. Please sign in again.",
  "Your sign-in attempt expired. Please sign in again.",
  "Invalid two-factor session.",
  "Your session is no longer valid. Please sign in again.",
  "You have been signed out. Please sign in again.",
  "Your session has expired. Please sign in again.",
  "Too many requests. Please try again later.",
];

function literalMessages(file) {
  const text = fs.readFileSync(path.join(BACKEND, file), "utf8");
  const messages = [];
  for (const match of text.matchAll(/new ApiError\(\s*\d+,\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)')/g)) {
    messages.push((match[1] ?? match[2]).replace(/\\(["'\\])/g, "$1"));
  }
  return messages;
}

describe("server messages in Hindi", () => {
  it("translates what a project receipt can be refused for", () => {
    for (const message of ["Project not found", "Amount must be more than 0", "Pick a category", "Nothing is pending on this project. If the deal changed, edit the project amount first."]) {
      expect(EXACT[message]).toBeTruthy();
    }
    expect(knownServerMessageInHindi("Only ₹1,18,000 is pending on this project. If the deal changed, edit the project amount first.")).toContain("₹1,18,000");
  });

  it("has a Hindi entry for every literal message the app can receive", () => {
    const missing = [];
    for (const file of APP_FILES) {
      for (const message of literalMessages(file)) {
        if (!Object.prototype.hasOwnProperty.call(EXACT, message)) missing.push(`${file}: ${message}`);
      }
    }
    for (const message of BY_HAND) {
      if (!Object.prototype.hasOwnProperty.call(EXACT, message)) missing.push(`(by hand): ${message}`);
    }
    expect(missing).toEqual([]);
    expect(SKIPPED_FILES).toBe(8);
  });

  it("writes every entry in Hindi", () => {
    const notHindi = Object.entries(EXACT).filter(([, hindi]) => !/[\u0900-\u097F]/.test(hindi));
    expect(notHindi).toEqual([]);
  });

  it("keeps the numbers and names in messages with values", () => {
    expect(knownServerMessageInHindi("You are 3.2 km from the site. You can tap Arrived only at the site.")).toBe(
      "आप साइट से 3.2 km दूर हैं। साइट पर पहुँचकर ही 'पहुँच गया' दबा सकते हैं।"
    );
    expect(knownServerMessageInHindi("You are 450 m from the site. You can mark the visit done only at the site.")).toContain("450 m");
    expect(knownServerMessageInHindi("Your location is not precise enough (±85 m). Step into the open or wait a moment, then try again.")).toContain(
      "±85 m"
    );
    expect(
      knownServerMessageInHindi(
        "You already have a pending or approved leave request covering 10 Dec 2026 to 12 Dec 2026. Pick days that are not already requested."
      )
    ).toBe("10 दिसंबर 2026 से 12 दिसंबर 2026 की छुट्टी आप पहले ही माँग चुके हैं। दूसरे दिन चुनें।");
    expect(knownServerMessageInHindi("This claim was already approved.")).toBe("यह खर्चा पहले से मंज़ूर है।");
    expect(knownServerMessageInHindi("A visit can have up to 6 photos.")).toContain("6");
    expect(hindiDates("3 Sept 2026")).toBe("3 सितंबर 2026");
  });

  it("translates the leave rules of Part 2 (2026-12-11) with their numbers", () => {
    expect(knownServerMessageInHindi("A short leave can be at most 2 hours.")).toBe("शॉर्ट लीव ज़्यादा से ज़्यादा 2 घंटे की होती है।");
    expect(knownServerMessageInHindi("Only 2 short leaves are allowed in a month.")).toBe("महीने में सिर्फ़ 2 शॉर्ट लीव मिलती हैं।");
    expect(knownServerMessageInHindi("Leave of more than 5 days at one time needs a written reason and the admin's approval.")).toContain("5 दिन");
    expect(knownServerMessageInHindi("Not enough comp-offs: 1 available for these dates.")).toContain("1 बाकी");
    expect(knownServerMessageInHindi("Not enough comp-offs: 0 available, 2 needed.")).toContain("2 चाहिए");
    expect(knownServerMessageInHindi("A comp-off is a full day off.")).toMatch(/[ऀ-ॿ]/);
  });

  it("knows nothing about a message it was never given", () => {
    expect(knownServerMessageInHindi("Something entirely new from the server")).toBeNull();
    expect(PATTERNS.length).toBeGreaterThan(5);
  });

  describe("messageFromError", () => {
    afterEach(() => setLanguageNow("en"));

    const refusal = (status, message) => ({ response: { status, data: { message } }, request: {} });

    it("shows a known server message in Hindi", () => {
      setLanguageNow("hi");
      expect(messageFromError(refusal(409, "You're already on break."))).toBe("आप पहले से ब्रेक पर हैं।");
    });

    it("shows the line for its kind of refusal when the message is unknown", () => {
      setLanguageNow("hi");
      expect(messageFromError(refusal(403, "A brand new refusal"))).toBe(generalMessageForStatus(403));
      expect(messageFromError(refusal(502, "Bad gateway"))).toBe(generalMessageForStatus(502));
    });

    it("keeps the server's own words in English", () => {
      expect(messageFromError(refusal(409, "You're already on break."))).toBe("You're already on break.");
    });
  });
});
