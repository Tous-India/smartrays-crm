/**
 * The server's messages in Hindi (2026-12-08). The backend answers in
 * English and stays unchanged; the app shows its words in Hindi when the
 * phone is in Hindi. Three layers, tried in order:
 *
 *   EXACT     the message word for word → Hindi
 *   PATTERNS  a message with a number or a name in it → Hindi, keeping them
 *   by status an unknown message never reaches staff in English: a short
 *             Hindi line for its kind of refusal (generalMessageForStatus)
 *
 * Only Hindi is looked up; in English the server's own words are shown.
 * serverMessages.test.js reads backend/src and fails when a message the app
 * can receive has no entry here.
 */

// The shared "the app sent something wrong" line, for checks that only a bug
// in the app (never the person) can trip.
const APP_PROBLEM = "ऐप में कुछ गड़बड़ है। ऐप बंद करके फिर खोलें।";
const NO_PERMISSION = "आपको यह करने की अनुमति नहीं है।";
const SIGN_IN_AGAIN = "फिर से लॉग इन करें।";

export const EXACT = {
  "notificationsAllowed must be true or false": APP_PROBLEM,
  // --- Leave and team rules (audit, 15 Dec 2026) ---------------------------
  "Paid leave is one day at a time — only one paid day is given per month. For a longer leave choose Unpaid.":
    "सवेतन छुट्टी एक बार में एक ही दिन की होती है — हर महीने एक सवेतन दिन मिलता है। लंबी छुट्टी के लिए अवैतनिक चुनें।",
  "You cannot decide your own leave request — the admin decides it":
    "आप अपनी छुट्टी की अर्ज़ी पर खुद फ़ैसला नहीं कर सकते — इसका फ़ैसला एडमिन करेंगे।",
  "A person cannot be their own reporting manager": "कोई व्यक्ति खुद अपना रिपोर्टिंग मैनेजर नहीं हो सकता।",
  "Please choose a password different from the one you were given": "जो पासवर्ड आपको मिला था, उससे अलग पासवर्ड चुनें।",
  "Your password is already set. Change it from Settings.": "आपका पासवर्ड पहले से बना है। इसे सेटिंग्स से बदलें।",
  "Your password was reset. Please sign in again.": "आपका पासवर्ड बदला गया है। फिर से लॉग इन करें।",
  "Please set your own password to continue. Update the app or sign in on the website.": "आगे बढ़ने के लिए अपना पासवर्ड बनाएँ। ऐप अपडेट करें या वेबसाइट पर लॉग इन करें।",
  "refreshToken must be text": APP_PROBLEM,
  "This account cannot be a reporting manager": "यह खाता रिपोर्टिंग मैनेजर नहीं बन सकता।",

  // --- A payment's method, reference and proof (15 Dec 2026) ---------------
  "Project not found": "यह प्रोजेक्ट नहीं मिला।",
  "Amount must be more than 0": "रकम 0 से ज़्यादा डालें।",
  "Date is not a valid date": "सही तारीख चुनें।",
  "Pick a category": "चुनें पैसा किस काम के लिए था।",
  "Pick how it was paid": "चुनें पैसा कैसे दिया गया।",
  "The reference no. is too long": "रेफ़रेंस नंबर बहुत लंबा है।",
  "The proof is too big. Choose a file under 4 MB.": "सबूत की फ़ाइल बहुत बड़ी है। 4 MB से छोटी फ़ाइल चुनें।",
  "The proof could not be read. Please choose it again.": "सबूत की फ़ाइल पढ़ी नहीं गई। फिर से चुनें।",
  "The proof must be a photo (JPG, PNG or WebP) or a PDF.": "सबूत फ़ोटो (JPG, PNG, WebP) या PDF हो।",
  "Pick the customer before the project": "पहले ग्राहक चुनें, फिर प्रोजेक्ट।",
  "Nothing is pending on this project. If the deal changed, edit the project amount first.": "इस प्रोजेक्ट पर कुछ बाकी नहीं है। सौदा बदला हो तो पहले प्रोजेक्ट की रकम बदलें।",

  // --- Sign in, session, two-factor ---------------------------------------
  "Invalid email or password": "ईमेल या पासवर्ड गलत है।",
  "Your current password is incorrect": "आपका अभी का पासवर्ड गलत है।",
  "Your password is incorrect": "आपका पासवर्ड गलत है।",
  "This account has been deactivated": "यह खाता बंद कर दिया गया है। ऑफ़िस से बात करें।",
  "This account has been deactivated.": "यह खाता बंद कर दिया गया है। ऑफ़िस से बात करें।",
  "User not found": "यह व्यक्ति नहीं मिला।",
  "User no longer exists.": "यह खाता अब नहीं है। ऑफ़िस से बात करें।",
  "This password reset link is invalid or has expired": "पासवर्ड बदलने का लिंक पुराना हो गया है। नया लिंक मँगाएँ।",
  "A code from your authenticator app, or a recovery code, is required": "ऑथेंटिकेटर ऐप का कोड या रिकवरी कोड डालें।",
  "A reset token is required": "पासवर्ड बदलने का लिंक अधूरा है। नया लिंक मँगाएँ।",
  "A valid email is required": "सही ईमेल डालें।",
  "A verification code is required": "कोड डालें।",
  "Role is required": "भूमिका चुनें।",
  "Reporting manager must be a user id or empty": "सही रिपोर्टिंग मैनेजर चुनें।",
  "Department must be text or empty": "सही विभाग चुनें।",
  "Designation must be text": "सही पद चुनें।",
  "teamId must be a string id or null": "सही टीम चुनें।",
  "Name is required": "नाम डालें।",
  "New password must be at least 8 characters": "नया पासवर्ड कम से कम 8 अक्षर का हो।",
  "Password is required": "पासवर्ड डालें।",
  "Password must be at least 8 characters long": "पासवर्ड कम से कम 8 अक्षर का हो।",
  "Your current password is required to turn off two-factor authentication": "टू-फ़ैक्टर बंद करने के लिए अपना पासवर्ड डालें।",
  "Your current password is required": "अपना अभी का पासवर्ड डालें।",
  "Your new password must be different from your current one": "नया पासवर्ड पुराने से अलग रखें।",
  "Your own password is required to reset someone else's two-factor authentication": "किसी और का टू-फ़ैक्टर हटाने के लिए अपना पासवर्ड डालें।",
  "Your own two-factor code is required": "अपना टू-फ़ैक्टर कोड डालें।",
  "Enable two-factor authentication on your own account before resetting someone else's.":
    "पहले अपने खाते पर टू-फ़ैक्टर चालू करें, फिर किसी और का हटाएँ।",
  "targetUserId is required": APP_PROBLEM,
  "deviceId must be a string": APP_PROBLEM,
  "deviceLabel must be a string": APP_PROBLEM,
  "refreshToken is required": `लॉग इन खत्म हो गया। ${SIGN_IN_AGAIN}`,
  "Two-factor authentication is not enabled for this account": "इस खाते पर टू-फ़ैक्टर चालू नहीं है।",
  "That code isn't valid. Check your authenticator app and try again.": "कोड गलत है। ऑथेंटिकेटर ऐप देखकर फिर से डालें।",
  "That code isn't valid.": "कोड गलत है।",
  "Start enrolment before confirming it": "पहले टू-फ़ैक्टर शुरू करें।",
  "Two-factor authentication is already enabled. Reset it first to re-enrol.": "टू-फ़ैक्टर पहले से चालू है।",
  "Too many incorrect codes. Please sign in again from the start.": `बहुत बार गलत कोड डाला। शुरू से ${SIGN_IN_AGAIN}`,
  "Authentication required. Please log in.": `लॉग इन खत्म हो गया। ${SIGN_IN_AGAIN}`,
  "Invalid or expired session. Please log in again.": `लॉग इन खत्म हो गया। ${SIGN_IN_AGAIN}`,
  "Two-factor verification is not complete. Please sign in again.": `कोड की जाँच पूरी नहीं हुई। ${SIGN_IN_AGAIN}`,
  "Two-factor session missing. Please sign in again.": `लॉग इन अधूरा रह गया। ${SIGN_IN_AGAIN}`,
  "Your sign-in attempt expired. Please sign in again.": `लॉग इन का समय निकल गया। ${SIGN_IN_AGAIN}`,
  "Invalid two-factor session.": `लॉग इन अधूरा रह गया। ${SIGN_IN_AGAIN}`,
  "Your session is no longer valid. Please sign in again.": `लॉग इन खत्म हो गया। ${SIGN_IN_AGAIN}`,
  "You have been signed out. Please sign in again.": `आप लॉग आउट हो गए। ${SIGN_IN_AGAIN}`,
  "Your session has expired. Please sign in again.": `लॉग इन का समय खत्म हो गया। ${SIGN_IN_AGAIN}`,
  "Too many requests. Please try again later.": "बहुत बार कोशिश हुई। थोड़ी देर बाद फिर करें।",

  // --- Permissions ----------------------------------------------------------
  "You do not have permission to perform this action": NO_PERMISSION,
  "Only an admin can perform this action": "यह काम सिर्फ़ एडमिन कर सकते हैं।",

  // --- Attendance -----------------------------------------------------------
  "A photo is required to prove physical presence at check-in/check-out.": "चेक इन / चेक आउट के लिए फ़ोटो ज़रूरी है।",
  "A reason is required when changing a manual mark": "बदलने का कारण लिखें।",
  "A reason is required when marking attendance by hand": "हाज़िरी हाथ से लगाने का कारण लिखें।",
  "check-out time must be after the check-in time.": "चेक आउट का समय चेक इन के बाद का होना चाहिए।",
  "Admin accounts do not track attendance": "एडमिन की हाज़िरी नहीं लगती।",
  "You can only mark attendance for your own direct reports": "आप सिर्फ़ अपनी टीम की हाज़िरी लगा सकते हैं।",
  "Attendance record not found": "हाज़िरी नहीं मिली।",
  "Employee not found": "कर्मचारी नहीं मिला।",
  "No open check-in found — check in before checking out.": "आप चेक इन नहीं हैं। पहले चेक इन करें।",
  "No open check-in found — check in before starting a break.": "आप चेक इन नहीं हैं। ब्रेक से पहले चेक इन करें।",
  "No open check-in found — heartbeats are only accepted during an open shift.": "आप चेक इन नहीं हैं।",
  "No open check-in found.": "आप चेक इन नहीं हैं।",
  "You are already checked in — check out before checking in again.": "आप पहले से चेक इन हैं।",
  // Safe automatic retry (idempotency.middleware.js, 2026-12-08).
  "The first attempt is still being processed. Try again in a moment.": "पहली बार भेजा गया अभी चल रहा है। थोड़ी देर में फिर कोशिश करें।",
  "Invalid Idempotency-Key": APP_PROBLEM,
  "This Idempotency-Key was already used for a different request": APP_PROBLEM,
  "You're already on break.": "आप पहले से ब्रेक पर हैं।",
  "You're not currently on break.": "आप अभी ब्रेक पर नहीं हैं।",
  "You're still on break — end your break before checking out.": "आप ब्रेक पर हैं। पहले ब्रेक खत्म करें, फिर चेक आउट करें।",
  "You've already used your one break for this shift.": "इस ड्यूटी का एक ब्रेक आप ले चुके हैं।",
  "This day has a real check-in and cannot be changed from the roster — its photo and location data would be lost.":
    "इस दिन असली चेक इन है, इसे यहाँ से नहीं बदल सकते।",
  "An attendance record already exists for this employee on this date — edit it instead of creating a new one.":
    "इस दिन की हाज़िरी पहले से है। उसी को बदलें।",
  "This employee already has an attendance record for that date — only days with no record at all can be marked.":
    "इस दिन की हाज़िरी पहले से है।",
  "coords.accuracy must be a non-negative number of metres": APP_PROBLEM,
  "coords.lat and coords.lng are required numbers": "लोकेशन नहीं मिली। फिर से कोशिश करें।",
  "coords.lat must be between -90 and 90": "लोकेशन गलत आई। फिर से कोशिश करें।",
  "coords.lng must be between -180 and 180": "लोकेशन गलत आई। फिर से कोशिश करें।",
  "employeeId is required": APP_PROBLEM,
  "format must be either 'pdf' or 'xlsx'": APP_PROBLEM,
  "from must be before or equal to to": "शुरू की तारीख आखिरी तारीख से पहले हो।",
  "month must be in YYYY-MM format": APP_PROBLEM,

  // --- Location ---------------------------------------------------------------
  "date must be YYYY-MM-DD": APP_PROBLEM,
  "You cannot see this person's day": "आप इस व्यक्ति का दिन नहीं देख सकते।",
  "You do not have permission to view location data": "आप लोकेशन नहीं देख सकते।",
  "No active shift — check in before location tracking can start.": "आप चेक इन नहीं हैं। लोकेशन चेक इन के बाद चलेगी।",
  "disclosureVersion is required": APP_PROBLEM,
  "events must be a non-empty list": APP_PROBLEM,
  "from must not be after to": "शुरू की तारीख आखिरी तारीख से पहले हो।",
  "pings must contain at least one ping": APP_PROBLEM,

  // --- Leave ------------------------------------------------------------------
  "You can only act on leave requests from your own direct reports": "आप सिर्फ़ अपनी टीम की छुट्टी देख सकते हैं।",
  "You can only view the leave balance of your own direct reports": "आप सिर्फ़ अपनी टीम की छुट्टी देख सकते हैं।",
  "You do not have permission to view all leave requests": "आप सबकी छुट्टियाँ नहीं देख सकते।",
  "You do not have permission to view leave requests": "आप छुट्टियाँ नहीं देख सकते।",
  "You do not have permission to view this employee's leave balance": "आप इनकी छुट्टियाँ नहीं देख सकते।",
  "You do not have permission to view your team's leave requests": "आप टीम की छुट्टियाँ नहीं देख सकते।",
  "Leave request not found": "छुट्टी की अर्ज़ी नहीं मिली।",
  "Only a pending leave request can be approved": "यह अर्ज़ी पहले ही तय हो चुकी है।",
  "Only a pending leave request can be declined": "यह अर्ज़ी पहले ही तय हो चुकी है।",
  "This employee has already used their one paid leave for this month.": "इस महीने की एक पेड छुट्टी ली जा चुकी है।",
  "Admin accounts do not request leave for themselves — specify employeeId to request on behalf of an employee.":
    "एडमिन अपनी छुट्टी नहीं माँगते। कर्मचारी चुनें।",
  "A single paid leave request cannot exceed 1 day — only one paid leave is provided per month.":
    "पेड छुट्टी एक बार में सिर्फ़ 1 दिन की होती है — महीने में एक।",
  "A half-day leave request must have the same startDate and endDate": "आधे दिन की छुट्टी एक ही दिन की होती है।",
  // Part 2 (2026-12-11): short leave and comp-off (leave.service.js assertLeaveRules).
  "A short leave is for part of one day only.": "शॉर्ट लीव सिर्फ़ एक दिन के कुछ हिस्से की होती है।",
  "Give the time the short leave starts (HH:MM).": "शॉर्ट लीव शुरू होने का समय चुनें।",
  "A comp-off is a full day off.": "कॉम्प-ऑफ़ पूरे दिन की छुट्टी है, आधे दिन की नहीं।",
  "A reason is required": "कारण चुनें।",
  "A valid endDate is required": "आखिरी दिन चुनें।",
  "A valid startDate is required": "पहला दिन चुनें।",
  "isHalfDay must be a boolean": APP_PROBLEM,
  "reason must be a string": APP_PROBLEM,
  "scope must be one of: own, team, all": APP_PROBLEM,
  "startDate must be before or equal to endDate": "पहला दिन आखिरी दिन से पहले हो।",

  // --- Services (work) -------------------------------------------------------
  "assignedToId must be an active user you can assign to": "ऐसा व्यक्ति चुनें जिसे आप काम दे सकते हैं।",
  "Service not found": "काम नहीं मिला।",
  "Subtask not found": "यह छोटा काम नहीं मिला।",
  "This is a site visit. It is completed by tapping Done at the site, in the app.": "यह साइट विज़िट है। साइट पर पहुँचकर ऐप में 'हो गया' दबाएँ।",
  "Change status via PATCH /services/:id/status": APP_PROBLEM,
  "Every subtask needs a title": "हर छोटे काम का नाम लिखें।",
  "Title cannot be empty": "नाम खाली नहीं हो सकता।",
  "Title is required": "नाम लिखें।",
  "assignedToId is required": "किसे देना है, चुनें।",
  "isDone must be true or false": APP_PROBLEM,
  "subtasks must be an array": APP_PROBLEM,

  // --- Complaints ---------------------------------------------------------------
  "Each photo must be smaller than 5 MB.": "फ़ोटो बहुत बड़ी है।",
  "The photo could not be read. Please try again.": "फ़ोटो नहीं खुली। फिर से लें।",
  "Assign this complaint first.": "पहले शिकायत किसी को दें।",
  "Link the complaint to a customer first.": "पहले शिकायत को ग्राहक से जोड़ें।",
  "Please choose a customer.": "ग्राहक चुनें।",
  "Please choose a priority: Low, Medium, High or Urgent.": "कितना ज़रूरी है, चुनें।",
  "Please choose a visit date.": "जाने का दिन चुनें।",
  "The visit date cannot be in the past.": "जाने का दिन आज या उसके बाद का चुनें।",
  "Please choose an active staff member.": "काम करने वाला व्यक्ति चुनें।",
  "Please choose who should handle it.": "किसे देना है, चुनें।",
  "Please choose: On the way, Working or Resolved.": "चुनें: रास्ते में, काम चालू या हो गया।",
  "Please say why you are sending it back.": "वापस भेजने का कारण बताएँ।",
  "Please take a photo.": "फ़ोटो लें।",
  "This complaint is already resolved.": "यह शिकायत पहले ही ठीक हो चुकी है।",
  "This number is already saved for the customer.": "यह नंबर ग्राहक के पास पहले से सेव है।",
  "You do not have permission to assign complaints": "आप शिकायत किसी को नहीं दे सकते।",
  "You do not have permission to link complaints to customers": "आप शिकायत को ग्राहक से नहीं जोड़ सकते।",
  "You do not have permission to save contacts": "आप नंबर सेव नहीं कर सकते।",
  "Complaint not found": "शिकायत नहीं मिली।",
  // New complaint from the staff side (2026-12-11)
  "Only an admin or the Service department can add a complaint": "शिकायत सिर्फ़ एडमिन या सर्विस विभाग जोड़ सकता है।",
  "Please choose the source: Online, Manual, Customer call, Customer filled or Self observed.": "चुनें कि शिकायत कैसे आई।",
  "Please describe the problem.": "समस्या लिखें।",
  "Please choose a customer from the list.": "सूची से ग्राहक चुनें।",
  "Please choose the customer, or type a name.": "ग्राहक चुनें, या नाम लिखें।",
  "Please enter a valid phone number.": "सही फ़ोन नंबर डालें।",
  "Please choose a time from the list.": "सूची से समय चुनें।",

  // --- Leads: edit, Not eligible, convert (2026-12-11, app parity B2) --------------
  "A reason is required when a lead is marked Not eligible": "पात्र नहीं होने की वजह लिखें।",
  "A reason is required when marking a lead Not eligible": "पात्र नहीं होने की वजह लिखें।",
  "Budget cannot be negative": "बजट 0 से कम नहीं हो सकता।",
  "clientType cannot be cleared — it is required": "ग्राहक का प्रकार चुनें।",
  "clientType is required": "ग्राहक का प्रकार चुनें।",
  "monthlyElectricityBill cannot be negative": "बिजली बिल 0 से कम नहीं हो सकता।",
  "estimatedUnitsConsumed cannot be negative": "यूनिट 0 से कम नहीं हो सकती।",
  "estimatedCapacityKw cannot be negative": "kW 0 से कम नहीं हो सकता।",
  "siteSurveyDate must be a valid date": "सर्वे की सही तारीख चुनें।",
  "projectManagerId is required to convert a lead to a customer": "प्रोजेक्ट मैनेजर चुनें।",
  "projectManagerId is required": "प्रोजेक्ट मैनेजर चुनें।",
  "companyName is required": "कंपनी / ग्राहक का नाम लिखें।",
  "amount cannot be negative": "रकम 0 से कम नहीं हो सकती।",

  // --- Site visits ---------------------------------------------------------------
  "Your location is needed. Please allow location and try again.": "लोकेशन चाहिए। लोकेशन चालू करके फिर से करें।",
  "That photo is too large.": "फ़ोटो बहुत बड़ी है।",
  "The photo could not be read. Please take it again.": "फ़ोटो नहीं खुली। फिर से लें।",
  "Choose a customer for the visit.": "विज़िट के लिए ग्राहक चुनें।",
  "Choose one of the customers you look after.": "अपने ग्राहकों में से चुनें।",
  "Choose the day of the visit.": "विज़िट का दिन चुनें।",
  "Only photos taken with the camera can be added.": "सिर्फ़ कैमरे से ली गई फ़ोटो लगेगी।",
  "Pick the site on the map (or find it by its address) before assigning the visit.": "पहले नक्शे पर साइट चुनें।",
  "Take a photo first.": "पहले फ़ोटो लें।",
  "Only the person this visit is assigned to can do this.": "यह काम सिर्फ़ वही कर सकता है जिसे विज़िट दी गई है।",
  "Visit not found": "विज़िट नहीं मिली।",
  "Add at least one photo of the site before marking the visit done.": "पहले साइट की कम से कम एक फ़ोटो लें।",
  "Please check in first — Arrived works during your shift.": "पहले चेक इन करें।",
  "Tap Arrived at the site first, then take the photos.": "पहले साइट पर 'पहुँच गया' दबाएँ, फिर फ़ोटो लें।",
  "Tap Arrived at the site first.": "पहले साइट पर 'पहुँच गया' दबाएँ।",
  "This photo was not taken just now. Please take a new photo at the site.": "यह फ़ोटो अभी की नहीं है। साइट पर नई फ़ोटो लें।",
  "This visit is already done.": "यह विज़िट पहले ही पूरी हो चुकी है।",
  // Visits for a new lead (2026-12-11)
  "Choose either a customer or a new lead for the visit — one of the two.": "विज़िट के लिए ग्राहक या नया लीड — दोनों में से एक चुनें।",
  "Choose one of the leads you look after.": "अपने लीड में से चुनें।",

  // --- Site surveys (2026-12-11) ---------------------------------------------------
  "A survey is for a lead or a customer — send exactly one of leadId or customerId.": APP_PROBLEM,
  "Send exactly one of leadId, customerId or visitId.": APP_PROBLEM,
  "A survey stays with the lead or customer it was made for.": "सर्वे उसी लीड या ग्राहक का रहता है जिसके लिए बना था।",
  "Email is not valid.": "ईमेल सही नहीं है।",
  "For a Hybrid system, choose the battery: Lead acid or Lithium.": "हाइब्रिड सिस्टम के लिए बैटरी चुनें: लेड एसिड या लिथियम।",
  "For a Hybrid system, say whether backup is required.": "हाइब्रिड सिस्टम के लिए बताएँ कि बैकअप चाहिए या नहीं।",
  "Only photos (JPG, PNG or WebP) can be added.": "सिर्फ़ फ़ोटो (JPG, PNG या WebP) लग सकती है।",
  "That visit was not found.": "वह विज़िट नहीं मिली।",
  "The roof photo could not be read. Please take it again.": "छत की फ़ोटो नहीं खुली। फिर से लें।",
  "Write the name of the Discom.": "डिस्कॉम का नाम लिखें।",
  "Only the person who did the visit, a manager or the admin can change a survey.": "सर्वे सिर्फ़ विज़िट करने वाला, मैनेजर या एडमिन बदल सकता है।",
  "Only the person who did the visit, a manager or the admin can fill in a survey.": "सर्वे सिर्फ़ विज़िट करने वाला, मैनेजर या एडमिन भर सकता है।",
  "Survey not found": "सर्वे नहीं मिला।",
  "Lead not found": "लीड नहीं मिला।",
  "Customer not found": "ग्राहक नहीं मिला।",

  // --- Expenses --------------------------------------------------------------------
  "The receipt photo could not be read. Please take it again.": "बिल की फ़ोटो नहीं खुली। फिर से लें।",
  "Add a photo of the receipt.": "बिल की फ़ोटो लें।",
  "Only a staff claim needs approval.": "सिर्फ़ स्टाफ़ के खर्चे को मंज़ूरी चाहिए।",
  "Only an approved claim can be marked paid back.": "सिर्फ़ मंज़ूर खर्चे का पैसा वापस दिया जा सकता है।",
  "Pick a customer from the list.": "सूची से ग्राहक चुनें।",
  "Pick a project from the list.": "सूची से प्रोजेक्ट चुनें।",
  "That project belongs to a different customer.": "यह प्रोजेक्ट किसी और ग्राहक का है।",
  "The receipt must be a photo (JPEG, PNG or WebP).": "बिल की फ़ोटो लें।",
  "The receipt must be a photo (JPEG, PNG or WebP) or a PDF.": "बिल की फ़ोटो या PDF दें।",
  "The receipt is too big. Choose a file under 4 MB.": "बिल की फ़ाइल बहुत बड़ी है। 4 MB से छोटी फ़ाइल चुनें।",
  "You can only claim for yourself.": "आप सिर्फ़ अपना खर्चा डाल सकते हैं।",
  "Pick a staff member from the list.": "सूची से स्टाफ़ चुनें।",
  "This claim was already decided, so only an admin can remove it.": "यह खर्चा तय हो चुका है। अब सिर्फ़ एडमिन हटा सकते हैं।",
  "You can only decide claims from your own team.": "आप सिर्फ़ अपनी टीम के खर्चे देख सकते हैं।",
  "You cannot approve your own claim.": "आप अपना खर्चा खुद मंज़ूर नहीं कर सकते।",
  "You do not have permission to approve expenses": "आप खर्चे मंज़ूर नहीं कर सकते।",
  "You do not have permission to delete expenses": "आप खर्चे नहीं हटा सकते।",
  "You do not have permission to see Money In vs Out": NO_PERMISSION,
  "You do not have permission to see every expense": "आप सबके खर्चे नहीं देख सकते।",
  "You do not have permission to see expenses": "आप खर्चे नहीं देख सकते।",
  "You do not have permission to see your team's expenses": "आप टीम के खर्चे नहीं देख सकते।",
  "Expense not found": "खर्चा नहीं मिला।",
  "This claim is already marked paid back.": "इस खर्चे का पैसा पहले ही वापस दिया जा चुका है।",
  "Enter an amount greater than 0.": "रकम डालें।",
  "Notes are too long (1000 characters at most).": "नोट बहुत लंबा है।",
  "Paid to is too long.": "नाम बहुत लंबा है।",
  "Pick a category.": "खर्चे की तरह चुनें।",
  "Pick how it was paid.": "पैसे कैसे दिए, चुनें।",
  "Pick the date of the expense.": "खर्चे की तारीख चुनें।",
  "Say why the claim is rejected, so the person knows what to fix.": "नामंज़ूर करने का कारण बताएँ।",
  "That amount is too large. Check the number.": "रकम बहुत बड़ी है। नंबर जाँचें।",
  "The date cannot be in the future.": "आगे की तारीख नहीं चल सकती।",
  "from and to must be dates (YYYY-MM-DD)": APP_PROBLEM,
  "from must be on or before to": "शुरू की तारीख आखिरी तारीख से पहले हो।",

  // --- Notifications, push ---------------------------------------------------------
  "A valid subscription object (endpoint + keys) is required": APP_PROBLEM,
  "Notification not found": "सूचना नहीं मिली।",
  "endpoint is required": APP_PROBLEM,
  "keys.p256dh and keys.auth are required": APP_PROBLEM,
  "token is required": APP_PROBLEM,

  // --- Payroll (payslips) -------------------------------------------------------------
  "A valid month (1-12) and year are required": APP_PROBLEM,
  "month must be between 1 and 12": APP_PROBLEM,
  "An adjustment needs a non-zero amount": "रकम डालें।",
  "An adjustment needs a reason": "कारण लिखें।",
  "Invalid payment date": "भुगतान की तारीख गलत है।",
  "You do not have permission to view all payroll records": "आप सबकी सैलरी नहीं देख सकते।",
  "You do not have permission to view your payroll records": "आप सैलरी स्लिप नहीं देख सकते।",
  "No payroll record for that employee and period": "इस महीने की सैलरी स्लिप नहीं है।",
  "Payroll record not found": "सैलरी स्लिप नहीं मिली।",
  "This employee has no baseSalary set — an admin must set it (PATCH /users/:id) before payroll can be run":
    "इनकी सैलरी तय नहीं है। एडमिन से बात करें।",
  "This period is not approved yet — a payslip is only issued once the figures are final":
    "इस महीने की सैलरी अभी तय नहीं हुई। तय होने पर सैलरी स्लिप मिलेगी।",
  "format must be 'pdf' — payslips have no xlsx option": APP_PROBLEM,
  "month is required and must be an integer between 1 and 12": APP_PROBLEM,
  "regenerate must be either 'true' or 'false'": APP_PROBLEM,
  "scope must be one of: own, all": APP_PROBLEM,
  "year is required and must be a valid 4-digit year": APP_PROBLEM,

  // --- Teams, users, permissions ---------------------------------------------------------
  "type must match the name of an existing, active team type": APP_PROBLEM,
  "Only this team's head or an admin can change this": "इसे सिर्फ़ टीम हेड या एडमिन बदल सकते हैं।",
  "Team not found": "टीम नहीं मिली।",
  "Team type not found": "टीम की तरह नहीं मिली।",
  "A team type with this name already exists": "इस नाम की टीम पहले से है।",
  "A reason is required to delete a user": "हटाने का कारण लिखें।",
  "Deleted user not found": "हटाया गया यह व्यक्ति नहीं मिला।",
  "Cannot delete an active user — deactivate this user first": "पहले खाता बंद करें, फिर हटाएँ।",
  "managerId does not match an existing user": "मैनेजर नहीं मिला।",
  "managerId must belong to a user with role manager or admin": "मैनेजर या एडमिन चुनें।",
  "reassignLeadsTo does not match an existing user": "व्यक्ति नहीं मिला।",
  "Only this person's manager or an admin can change this": "इसे सिर्फ़ इनके मैनेजर या एडमिन बदल सकते हैं।",
  "You do not have permission to update this user": NO_PERMISSION,
  "You do not have permission to view users": NO_PERMISSION,
  "A user with this email already exists": "इस ईमेल का खाता पहले से है।",
  "We could not find your company from this email. Please contact the Smartrays office.": "इस ईमेल की कंपनी नहीं मिली। ऑफ़िस से बात करें।",
  "Your profile name and phone are managed by your manager. Ask them to enable self-editing.":
    "आपका नाम और फ़ोन आपके मैनेजर बदलते हैं। उनसे बात करें।",

  // --- Team & HR on the phone (2026-12-11, app parity B5) -------------------
  "month must be YYYY-MM": APP_PROBLEM,
  "Please write the reason": "वजह लिखें।",
  "This check-in was on time — no reason is needed.": "यह चेक इन समय पर था — वजह की ज़रूरत नहीं।",
  "The admin has already decided on this late check-in.": "इस देर से चेक इन पर एडमिन फ़ैसला कर चुके हैं।",
  "This day was a full day — no reason is needed.": "यह पूरा दिन था — वजह की ज़रूरत नहीं।",
  "The admin has already decided on this early check-out.": "इस जल्दी चेक आउट पर एडमिन फ़ैसला कर चुके हैं।",
  "A comp-off is earned only for a Sunday's work.": "कॉम्प-ऑफ़ सिर्फ़ रविवार के काम पर मिलता है।",
  "Nobody worked this Sunday: there is no check-in.": "इस रविवार किसी ने काम नहीं किया: कोई चेक इन नहीं है।",
  "This Sunday already gave a comp-off.": "इस रविवार का कॉम्प-ऑफ़ पहले ही मिल चुका है।",
  "decision must be confirmed or ignored": APP_PROBLEM,
  "This check-in was not late.": "यह चेक इन देर से नहीं था।",
  "decision must be ignored or half_day": APP_PROBLEM,
  "This day was not an early check-out.": "इस दिन जल्दी चेक आउट नहीं हुआ था।",
  "decision must be genuine or fake": APP_PROBLEM,
  "Please write a note saying what was wrong": "नोट में लिखें कि क्या गलत था।",
  "A note is required when marking attendance": "हाज़िरी लगाते समय नोट ज़रूरी है।",
  "A future day cannot be marked": "आगे के दिन की हाज़िरी नहीं लग सकती।",
  "Office location must be a valid latitude and longitude": "ऑफ़िस की लोकेशन सही नहीं है।",
  "Office radius must be between 25 and 5000 metres": "दूरी 25 से 5000 मीटर के बीच रखें।",
  "scope must be day, month or employee": APP_PROBLEM,
  "Name cannot be empty": "नाम खाली नहीं हो सकता।",
  "Email must be a valid email address": "सही ईमेल डालें।",
  "isActive must be a boolean": APP_PROBLEM,
  "managerId must be a string id or null": APP_PROBLEM,
  "baseSalary must be a non-negative number or null": APP_PROBLEM,
  "customerId must be a string id or null": APP_PROBLEM,
  "newPassword must be a string of at least 8 characters": "नया पासवर्ड कम से कम 8 अक्षर का हो।",
  "This account is deactivated. Reactivate it before sending the welcome email.": "यह खाता बंद है। वेलकम ईमेल भेजने से पहले इसे फिर चालू करें।",
};

// Hindi month names for the dates the server writes in English ("10 Dec 2026").
const MONTHS = {
  Jan: "जनवरी",
  Feb: "फ़रवरी",
  Mar: "मार्च",
  Apr: "अप्रैल",
  May: "मई",
  Jun: "जून",
  Jul: "जुलाई",
  Aug: "अगस्त",
  Sep: "सितंबर",
  Sept: "सितंबर",
  Oct: "अक्टूबर",
  Nov: "नवंबर",
  Dec: "दिसंबर",
};

/** "10 Dec 2026 to 12 Dec 2026" → "10 दिसंबर 2026 से 12 दिसंबर 2026". */
export function hindiDates(text) {
  return String(text)
    .replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sept|Sep|Oct|Nov|Dec)\b/g, (month) => MONTHS[month])
    .replace(/ to /g, " से ");
}

// The geofence actions the server names in "You can … only at the site."
const SITE_ACTIONS = {
  "tap Arrived": "'पहुँच गया' दबा सकते हैं",
  "add site photos": "फ़ोटो ले सकते हैं",
  "mark the visit done": "विज़िट पूरी कर सकते हैं",
};

const STATUS_WORDS = {
  approved: "मंज़ूर",
  rejected: "नामंज़ूर",
  pending: "रुका हुआ",
  paid_back: "पैसा वापस",
  Received: "मिली",
  Assigned: "दी गई",
  "On the way": "रास्ते में",
  Working: "काम चालू",
  Resolved: "ठीक हो गई",
};

/** [regular expression, (match) => Hindi] — the match's groups carry the numbers and names. */
export const PATTERNS = [
  [
    /^Only (₹[\d,]+) is pending on this project\. If the deal changed, edit the project amount first\.$/,
    (m) => `इस प्रोजेक्ट पर सिर्फ़ ${m[1]} बाकी है। सौदा बदला हो तो पहले प्रोजेक्ट की रकम बदलें।`,
  ],
  // Site visits (visit.service.js requireAtSite)
  [
    /^You are ([\d.]+ (?:km|m)) from the site\. You can (.+) only at the site\.$/,
    (m) => `आप साइट से ${m[1]} दूर हैं। साइट पर पहुँचकर ही ${SITE_ACTIONS[m[2]] || "यह कर सकते हैं"}।`,
  ],
  [
    /^Your location is not precise enough \(±(\d+) m\)\. Step into the open or wait a moment, then try again\.$/,
    (m) => `लोकेशन ठीक से नहीं मिली (±${m[1]} m)। खुली जगह में जाकर थोड़ी देर बाद फिर करें।`,
  ],
  [/^A visit can have up to (\d+) photos\.$/, (m) => `एक विज़िट में ज़्यादा से ज़्यादा ${m[1]} फ़ोटो लग सकती हैं।`],

  // Leave overlap (leave.service.js assertNoOverlappingLeave)
  [
    /^You already have a pending or approved leave request covering (.+)\. Pick days that are not already requested\.$/,
    (m) => `${hindiDates(m[1])} की छुट्टी आप पहले ही माँग चुके हैं। दूसरे दिन चुनें।`,
  ],
  [
    /^This employee already has a pending or approved leave request covering (.+)\. Pick days that are not already requested\.$/,
    (m) => `${hindiDates(m[1])} की छुट्टी पहले से माँगी हुई है। दूसरे दिन चुनें।`,
  ],
  [/^type must be one of: .+$/, () => APP_PROBLEM],
  // Part 2 (2026-12-11): leave.service.js assertLeaveRules / spendCompOffs
  [/^A short leave can be at most ([\d.]+) hours\.$/, (m) => `शॉर्ट लीव ज़्यादा से ज़्यादा ${m[1]} घंटे की होती है।`],
  [/^Only (\d+) short leaves are allowed in a month\.$/, (m) => `महीने में सिर्फ़ ${m[1]} शॉर्ट लीव मिलती हैं।`],
  [
    /^Leave of more than (\d+) days at one time needs a written reason and the admin's approval\.$/,
    (m) => `${m[1]} दिन से ज़्यादा की छुट्टी के लिए लिखकर कारण देना होगा, और एडमिन की मंज़ूरी चाहिए।`,
  ],
  [/^Not enough comp-offs: (-?\d+) available for these dates\.$/, (m) => `इतने कॉम्प-ऑफ़ नहीं हैं: इन तारीखों के लिए ${m[1]} बाकी हैं।`],
  [/^Not enough comp-offs: (\d+) available, (\d+) needed\.$/, (m) => `इतने कॉम्प-ऑफ़ नहीं हैं: ${m[1]} बाकी हैं, ${m[2]} चाहिए।`],

  // Complaints
  [/^This complaint is already (.+)\.$/, (m) => `यह शिकायत पहले से "${STATUS_WORDS[m[1]] || m[1]}" है।`],
  [/^Please keep the note under (\d+) characters\.$/, (m) => `नोट ${m[1]} अक्षर से छोटा रखें।`],
  [/^Please keep the reason under (\d+) characters\.$/, (m) => `कारण ${m[1]} अक्षर से छोटा रखें।`],

  [/^Please keep (?:the description|names|the address) under (\d+) characters\.$/, (m) => `इसे ${m[1]} अक्षर से छोटा रखें।`],

  // Site surveys (siteSurvey.service.js) — before the catch-all below, which
  // would read "Mobile must be …" as an app bug.
  [/^Please fill in: (.+)\.$/, (m) => `ये भरें: ${m[1]}।`],
  [/^That visit is not for this (lead|customer)\.$/, (m) => `यह विज़िट इस ${m[1] === "lead" ? "लीड" : "ग्राहक"} की नहीं है।`],
  [/^(.+) must be a phone number of at least 10 digits\.$/, (m) => `${m[1]}: कम से कम 10 अंकों का फ़ोन नंबर लिखें।`],
  [/^(.+) must be a number \(0 or more\)\.$/, (m) => `${m[1]}: संख्या लिखें (0 या ज़्यादा)।`],
  [/^(.+) must be Yes or No\.$/, (m) => `${m[1]}: हाँ या नहीं चुनें।`],
  [/^(.+) is not a valid date\.$/, (m) => `${m[1]}: तारीख सही नहीं है।`],

  // Expenses
  [/^This claim was already (\w+)\.$/, (m) => `यह खर्चा पहले से ${STATUS_WORDS[m[1]] || m[1]} है।`],
  [/^(Customer|Project) is not valid\.$/, (m) => (m[1] === "Customer" ? "ग्राहक सही नहीं है।" : "प्रोजेक्ट सही नहीं है।")],

  // Services
  [/^Only the assignee or someone who can edit services can .+$/, () => "यह काम सिर्फ़ वही कर सकता है जिसे काम दिया गया है।"],

  // Deactivating someone who still leads a team or owns open leads (user.service.js)
  [/^Cannot deactivate: this person .+$/, () => "अभी खाता बंद नहीं हो सकता: यह व्यक्ति किसी टीम के हेड हैं या इनके पास खुली लीड हैं। पहले CRM वेबसाइट पर इन्हें किसी और को सौंपें।"],

  // Payroll
  [/^No payroll records for (\d+)\/(\d+)$/, (m) => `${m[1]}/${m[2]} की सैलरी नहीं बनी है।`],

  // Rate limits with their own words (any "Too many …" line)
  [/^Too many .+$/, () => "बहुत बार कोशिश हुई। थोड़ी देर बाद फिर करें।"],

  // Validation lines only an app bug can trip: field names, ids, list values.
  [
    /^(?:[\w.[\]]+: )?(?:\w[\w.]*) (?:must be|must contain|may contain|is required|must not)\b.*$/,
    () => APP_PROBLEM,
  ],
  [/^pings\[\d+\]|^events\[\d+\]/, () => APP_PROBLEM],
];

const BY_STATUS = {
  400: "यह नहीं हो सका। जानकारी जाँचकर फिर से कोशिश करें।",
  401: "आपका लॉग-इन खत्म हो गया। फिर से लॉग-इन करें।",
  403: "आपको यह करने की अनुमति नहीं है।",
  404: "यह नहीं मिला। हो सकता है हटा दिया गया हो।",
  409: "यह पहले से हो चुका है।",
  413: "फ़ोटो बहुत बड़ी है।",
  429: "बहुत बार कोशिश हुई। थोड़ी देर बाद फिर करें।",
};
const SERVER_TROUBLE = "सर्वर में दिक्कत है। थोड़ी देर बाद फिर कोशिश करें।";
const GENERAL = "कुछ गड़बड़ हो गई। फिर से कोशिश करें।";

export function generalMessageForStatus(status) {
  if (status >= 500) return SERVER_TROUBLE;
  return BY_STATUS[status] || GENERAL;
}

/** The server's message in Hindi, or null when it is not a known one. */
export function knownServerMessageInHindi(message) {
  const text = String(message || "").trim();

  if (Object.prototype.hasOwnProperty.call(EXACT, text)) {
    return EXACT[text];
  }

  for (const [pattern, render] of PATTERNS) {
    const match = text.match(pattern);

    if (match) {
      return render(match);
    }
  }

  return null;
}
