import { isHindi } from "../i18n";
import { hindiDates } from "./serverMessages";

/**
 * Notification texts in Hindi (2026-12-08). The server writes a
 * notification's title and body in English (and stays unchanged); the app
 * shows them in Hindi when the phone is in Hindi — the in-app list
 * (`message`), the banner for one that arrives while the app is open
 * (`title` + `body`).
 *
 * PATTERNS: [field ("title" | "body"), regular expression, (match) => Hindi].
 * The `message` of an in-app notification is the push `body`, so it uses the
 * "body" patterns. An unknown text stays as the server wrote it (names and
 * numbers inside a notification are worth more than a vague Hindi line).
 *
 * The sources: backend/src/services/push.service.js (titles) and each
 * module's createNotification call (bodies).
 */

const LEAVE_TYPE = { paid: "पेड", unpaid: "बिना वेतन", "comp-off": "कॉम्प-ऑफ़", comp_off: "कॉम्प-ऑफ़", short_leave: "शॉर्ट" };
const MONTH_ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// "2027-03-31" (a comp-off's lapse day) → "31 मार्च 2027".
const hindiDayKey = (year, month, day) => hindiDates(`${Number(day)} ${MONTH_ABBR[Number(month) - 1] || month} ${year}`);
const EXPENSE_CATEGORY = {
  Material: "सामान",
  "Fuel / Travel": "पेट्रोल / किराया",
  Labour: "मज़दूरी",
  "Salary advance": "सैलरी एडवांस",
  Office: "ऑफ़िस",
  Tools: "औज़ार",
  Other: "अन्य",
};
const COMPLAINT_STATUS = {
  Received: "मिली",
  Assigned: "दी गई",
  "On the way": "रास्ते में",
  Working: "काम चालू",
  Resolved: "ठीक हो गई",
};
const PRIORITY = { Low: "कम", Medium: "सामान्य", High: "ज़्यादा", Urgent: "बहुत ज़रूरी" };
const COMPLAINT_SOURCE_WORDS = {
  Online: "ऑनलाइन",
  Manual: "मैनुअल",
  "Customer call": "ग्राहक का फ़ोन",
  "Customer filled": "ग्राहक ने भरा",
  "Self observed": "खुद देखा",
};

// The AMC services (amc/amcServices.js); "Other" comes as the office's own words.
const AMC_SERVICE = {
  "Preventive maintenance / inspection": "मेंटेनेंस और जाँच",
  "Inverter check": "इन्वर्टर की जाँच",
  "Earthing & wiring check": "अर्थिंग और वायरिंग की जाँच",
  "Generation report": "बिजली बनने की रिपोर्ट",
  "Breakdown support": "खराबी में मदद",
  "Net-meter support": "नेट-मीटर में मदद",
};

const word = (map, value) => map[value] || value;
// "today" / "tomorrow" / "in 12 days" (the AMC reminders) → आज / कल / 12 दिन में.
const hindiWhen = (text) => (text === "today" ? "आज" : text === "tomorrow" ? "कल" : text.replace(/^in (\d+) days$/, "$1 दिन में"));
const reasonSuffix = (reason) => (reason ? ` — ${reason}` : "");

const TITLES = {
  "New service assigned": "नया काम मिला",
  // 18 Dec 2026: put on a project or an AMC.
  "Project assigned to you": "आपको प्रोजेक्ट मिला",
  "AMC assigned to you": "आपको AMC मिला",
  // AMC and system warranty reminders (2026-12-11, app B3).
  "AMC renewal due": "AMC रिन्यू करना है",
  "Warranty ending": "वारंटी खत्म हो रही है",
  "Leave request": "छुट्टी की अर्ज़ी",
  "Leave approved": "छुट्टी मंज़ूर",
  "Leave declined": "छुट्टी नामंज़ूर",
  "Absence recorded": "गैरहाज़िरी दर्ज",
  "Check-in": "चेक इन",
  "Check-out": "चेक आउट",
  "Late check-in": "देर से चेक इन",
  "Early check-out": "जल्दी चेक आउट",
  "Attendance decision": "हाज़िरी पर फ़ैसला",
  "Hours changed after payroll": "सैलरी के बाद घंटे बदले",
  Break: "ब्रेक",
  "Break over": "ब्रेक खत्म",
  "Still checked in?": "अभी भी चेक इन हैं?",
  "New customer complaint": "ग्राहक की नई शिकायत",
  "Complaint assigned to you": "आपको शिकायत मिली",
  "Complaint update": "शिकायत की खबर",
  "Complaint sent back": "शिकायत वापस आई",
  "Complaint reminder": "शिकायत की याद",
  "Complaints today": "आज की शिकायतें",
  "Team member not tracked": "टीम सदस्य की लोकेशन नहीं आ रही",
  "Tracking is off": "ट्रैकिंग बंद है",
  // 2026-12-10: the titles the server now gives every other CRM notification.
  "New lead": "नई लीड",
  "Lead assigned to you": "आपको लीड मिली",
  "Follow-up due": "फॉलो-अप का समय",
  "Ticket assigned to you": "आपको टिकट मिला",
  "Expense claim to check": "जाँचने के लिए खर्च क्लेम",
  "Claim entered for you": "आपके लिए खर्चा डाला गया",
  "Expense approved": "खर्च मंज़ूर",
  "Expense rejected": "खर्च नामंज़ूर",
  "Expense paid back": "खर्च के पैसे लौटाए",
};

export const PATTERNS = [
  ...Object.entries(TITLES).map(([english, hindi]) => [
    "title",
    new RegExp(`^${english.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`),
    () => hindi,
  ]),

  // Attendance
  ["body", /^(.+) checked in$/, (m) => `${m[1]} ने चेक इन किया`],
  [
    "body",
    /^(.+) checked in (late|a little late) \((.+)\)(?: — reason: (.+)| — no reason given yet)$/,
    (m) => `${m[1]} ने ${m[2] === "late" ? "देर से" : "थोड़ी देर से"} चेक इन किया (${m[3]})${m[4] ? ` — कारण: ${m[4]}` : " — अभी कारण नहीं दिया"}`,
  ],
  ["body", /^(.+) gave a reason for checking in late on (.+?): (.+)$/, (m) => `${m[1]} ने ${hindiDates(m[2])} को देर से आने का कारण दिया: ${m[3]}`],
  ["body", /^(.+) checked out early on (.+?) \(([\d.]+) h\): (.+)$/, (m) => `${m[1]} ने ${hindiDates(m[2])} को जल्दी चेक आउट किया (${m[3]} घंटे): ${m[4]}`],
  ["body", /^Your late check-in on (.+) was counted as late\.$/, (m) => `${hindiDates(m[1])} का आपका देर से चेक इन देरी में गिना गया।`],
  ["body", /^Your late check-in on (.+) was excused\.$/, (m) => `${hindiDates(m[1])} का आपका देर से चेक इन माफ़ किया गया।`],
  ["body", /^Your early check-out on (.+) was made a half day\.$/, (m) => `${hindiDates(m[1])} का आपका जल्दी चेक आउट आधा दिन माना गया।`],
  ["body", /^Your early check-out on (.+) was excused\.$/, (m) => `${hindiDates(m[1])} का आपका जल्दी चेक आउट माफ़ किया गया।`],
  [
    "body",
    /^Your attendance on (.+?) was marked (present|half day|absent|on leave) by the admin: (.+)$/,
    (m) => `${hindiDates(m[1])} की आपकी हाज़िरी एडमिन ने "${{ present: "हाज़िर", "half day": "आधा दिन", absent: "गैरहाज़िर", "on leave": "छुट्टी" }[m[2]]}" लगाई: ${m[3]}`,
  ],
  ["body", /^(.+) checked out$/, (m) => `${m[1]} ने चेक आउट किया`],
  ["body", /^(.+) started a break$/, (m) => `${m[1]} ब्रेक पर गए`],
  ["body", /^(.+) ended their break$/, (m) => `${m[1]} का ब्रेक खत्म हुआ`],
  [
    "body",
    /^Your shift has been open for (\d+) hours\. Forgot to check out\?$/,
    (m) => `आपकी ड्यूटी ${m[1]} घंटे से चालू है। चेक आउट करना भूल गए?`,
  ],
  [
    "body",
    /^(.+)'s shift on (.+): late location fixes make it ([\d.]+) h \(payslip used ([\d.]+) h, ([+-]?[\d.]+) h\)\. (.+) payroll is (\w+), so the shift was not changed — add a payroll adjustment if due\.$/,
    (m) =>
      `${m[1]} की ${hindiDates(m[2])} की ड्यूटी: देर से आई लोकेशन से ${m[3]} घंटे बनते हैं (सैलरी में ${m[4]} घंटे लगे, फ़र्क ${m[5]} घंटे)। ` +
      `${hindiDates(m[6])} की सैलरी तय हो चुकी है, इसलिए ड्यूटी नहीं बदली — ज़रूरत हो तो सैलरी में बदलाव जोड़ें।`,
  ],

  // Leave
  [
    "body",
    /^(.+) requested (paid|unpaid|comp-off) leave( \(half day\))? from (.+) to (.+)$/,
    (m) => `${m[1]} ने ${hindiDates(m[4])} से ${hindiDates(m[5])} तक ${word(LEAVE_TYPE, m[2])} छुट्टी माँगी${m[3] ? " (आधा दिन)" : ""}`,
  ],
  // Part 2 (2026-12-11): short leave, and the comp-off a Sunday's work earns.
  [
    "body",
    /^(.+) requested a short leave on (.+) from (\d{1,2}:\d{2}) for ([\d.]+) h$/,
    (m) => `${m[1]} ने ${hindiDates(m[2])} को ${m[3]} बजे से ${m[4]} घंटे की शॉर्ट लीव माँगी`,
  ],
  [
    "body",
    /^Your Sunday work on (.+) was approved: 1 comp-off added\. Use it by (\d{4})-(\d{2})-(\d{2})\.$/,
    (m) => `${hindiDates(m[1])} (रविवार) के काम को मंज़ूरी मिली: 1 कॉम्प-ऑफ़ जुड़ा। इसे ${hindiDayKey(m[2], m[3], m[4])} तक इस्तेमाल करें।`,
  ],
  // Project money due (2026-12-11, project.service.js runProjectDueReminders).
  ["title", /^Payment due$/, () => "पेमेंट बाकी"],
  ["body", /^Payment due: (₹[\d,.]+) pending on (.+) \((.+)\)\.$/, (m) => `पेमेंट बाकी: ${m[2]} (${m[3]}) पर ${m[1]} आना बाकी है।`],
  [
    "body",
    /^Your (paid|unpaid|comp_off|short_leave) leave request \((.+) to (.+)\) has been (approved|declined)(?: — (.+))?$/,
    (m) =>
      `आपकी ${word(LEAVE_TYPE, m[1])} छुट्टी (${hindiDates(m[2])} से ${hindiDates(m[3])}) ${m[4] === "approved" ? "मंज़ूर" : "नामंज़ूर"} हो गई${reasonSuffix(m[5])}`,
  ],
  [
    "body",
    /^Your leave \((.+) to (.+)\) has been recorded as an unapproved absence — this is deducted at double rate$/,
    (m) => `आपकी छुट्टी (${hindiDates(m[1])} से ${hindiDates(m[2])}) बिना मंज़ूरी की गैरहाज़िरी मानी गई — इसकी दोगुनी कटौती होगी`,
  ],
  [
    "body",
    /^Your leave \((.+) to (.+)\) has been recorded as an unapproved absence — the day is unpaid$/,
    (m) => `आपकी छुट्टी (${hindiDates(m[1])} से ${hindiDates(m[2])}) बिना मंज़ूरी की गैरहाज़िरी मानी गई — उस दिन का वेतन नहीं मिलेगा`,
  ],

  // Services and site visits
  // AMC (2026-12-11, app B3 — amc/amcReminders.service.js): renewal, system warranty, a cleaning visit.
  ["body", /^AMC for (.+) ends on (.+?) \((today|tomorrow|in \d+ days)\)\. Please renew it\.$/, (m) => `${m[1]} का AMC ${hindiDates(m[2])} को खत्म हो रहा है (${hindiWhen(m[3])})। कृपया रिन्यू करें।`],
  ["body", /^System warranty for (.+) ends on (.+?) \((today|tomorrow|in \d+ days)\)\.$/, (m) => `${m[1]} के सिस्टम की वारंटी ${hindiDates(m[2])} को खत्म हो रही है (${hindiWhen(m[3])})।`],
  ["body", /^AMC visit \((.+?)\) for (.+) on (.+) has been added to your services\.$/, (m) => `${m[2]} का AMC काम (${word(AMC_SERVICE, m[1])}) ${hindiDates(m[3])} को है — आपके कामों में जोड़ दिया गया है।`],
  ["body", /^AMC cleaning visit for (.+) on (.+) has been added to your services\.$/, (m) => `${m[1]} की AMC सफ़ाई ${hindiDates(m[2])} को है — आपके कामों में जोड़ दी गई है।`],
  ["body", /^(.+) assigned you: (.+)$/, (m) => `${m[1]} ने आपको काम दिया: ${m[2]}`],

  // Complaints
  [
    "body",
    /^(.+) assigned you a complaint — (\w+) priority, visit (.+?) — (.+)$/,
    (m) =>
      `${m[1]} ने आपको शिकायत दी — ${word(PRIORITY, m[2])} ज़रूरी${m[3] && m[3] !== "null" ? `, जाना है ${hindiDates(m[3])}` : ""} — ${m[4]}`,
  ],
  [
    "body",
    /^Complaint (\S+) was reassigned to (.+)\. You no longer need to visit\.$/,
    (m) => `शिकायत ${m[1]} अब ${m[2]} को दे दी गई। आपको अब जाना नहीं है।`,
  ],
  [
    "body",
    /^(.+): complaint (\S+) is now (On the way|Working|Resolved|Assigned|Received)(?: — (.+))?$/,
    (m) => `${m[1]}: शिकायत ${m[2]} अब "${word(COMPLAINT_STATUS, m[3])}" है${reasonSuffix(m[4])}`,
  ],
  ["body", /^(.+) sent back complaint (\S+): (.+)$/, (m) => `${m[1]} ने शिकायत ${m[2]} वापस भेजी: ${m[3]}`],
  [
    "body",
    /^Complaint (\S+) from (.+) has not been assigned for (\d+) hours\.$/,
    (m) => `${m[2]} की शिकायत ${m[1]} ${m[3]} घंटे से किसी को नहीं दी गई।`,
  ],
  [
    "body",
    /^Complaint (\S+) from (.+): the visit date \((.+)\) has passed and it is not resolved yet\.$/,
    (m) => `${m[2]} की शिकायत ${m[1]}: जाने का दिन (${hindiDates(m[3])}) निकल गया, अभी ठीक नहीं हुई।`,
  ],
  ["body", /^No open customer complaints\.$/, () => "कोई खुली शिकायत नहीं है।"],
  [
    "body",
    /^Customer complaints: (\d+) new yesterday, (\d+) not assigned, (\d+) in progress, (\d+) past their visit date\.$/,
    (m) => `शिकायतें: कल ${m[1]} नई, ${m[2]} किसी को नहीं दी गईं, ${m[3]} पर काम चल रहा है, ${m[4]} का दिन निकल गया।`,
  ],
  // Added by staff (2026-12-11), with how it came in — before the public form's line below.
  [
    "body",
    /^New complaint (\S+) from (.+) \((Online|Manual|Customer call|Customer filled|Self observed), added by (.+?)\): (.+)$/,
    (m) => `${m[2]} से नई शिकायत ${m[1]} (${COMPLAINT_SOURCE_WORDS[m[3]]}, ${m[4]} ने जोड़ी): ${m[5]}`,
  ],
  ["body", /^New complaint (\S+) from (.+?): (.+)$/, (m) => `${m[2]} से नई शिकायत ${m[1]}: ${m[3]}`],

  // Live status alerts
  [
    "body",
    /^(.+): location is turned off on their phone since (.+)\.$/,
    (m) => `${m[1]}: ${m[2]} से फ़ोन की लोकेशन बंद है।`,
  ],
  [
    "body",
    /^(.+): no signal from their phone since (.+) — it may be off, or the app closed\.$/,
    (m) => `${m[1]}: ${m[2]} से फ़ोन से कोई खबर नहीं — फ़ोन बंद हो सकता है या ऐप बंद है।`,
  ],
  // B6 (2026-12-11): the person's own "tracking off" warning.
  [
    "body",
    /^Your location is off since (.+)\. Turn it on so your work is counted\.$/,
    (m) => `${m[1]} से आपकी लोकेशन बंद है। इसे चालू करें ताकि आपका काम गिना जाए।`,
  ],
  [
    "body",
    /^Smartrays has not heard from your phone since (.+)\. Open the app so tracking can restart\.$/,
    (m) => `${m[1]} से आपके फ़ोन से कोई खबर नहीं आई। ऐप खोलें ताकि ट्रैकिंग फिर से चालू हो।`,
  ],

  // Expenses
  ["body", /^(.+) entered a claim for you: ₹([\d,.]+), (.+)$/, (m) => `${m[1]} ने आपके लिए ${word(EXPENSE_CATEGORY, m[3])} का ₹${m[2]} खर्चा डाला`],
  ["body", /^(.+) claimed ₹([\d,.]+) for (.+)$/, (m) => `${m[1]} ने ${word(EXPENSE_CATEGORY, m[3])} का ₹${m[2]} खर्चा जमा किया`],
  [
    "body",
    /^Your (.+) claim of ₹([\d,.]+) was (approved|rejected)(?: — (.+))?$/,
    (m) => `आपका ${word(EXPENSE_CATEGORY, m[1])} का ₹${m[2]} खर्चा ${m[3] === "approved" ? "मंज़ूर" : "नामंज़ूर"} हुआ${reasonSuffix(m[4])}`,
  ],
  [
    "body",
    /^Your (.+) claim of ₹([\d,.]+) was paid back$/,
    (m) => `आपके ${word(EXPENSE_CATEGORY, m[1])} के ₹${m[2]} खर्चे का पैसा वापस मिल गया`,
  ],

  // Leads and old tickets (managers and admins)
  ["body", /^You've been assigned a lead: (.+)$/, (m) => `आपको नई लीड मिली: ${m[1]}`],
  ["body", /^Follow-up due in (.+) for (.+)$/, (m) => `${m[2]} से ${m[1]} में बात करनी है`],
  ["body", /^New website lead: (.+)$/, (m) => `वेबसाइट से नई लीड: ${m[1]}`],
  ["body", /^New requirement from the complaint form: (.+)$/, (m) => `शिकायत फ़ॉर्म से नई ज़रूरत: ${m[1]}`],
  ["body", /^You've been assigned a ticket: (.+)$/, (m) => `आपको नया टिकट मिला: ${m[1]}`],

  // Put on a project or an AMC (18 Dec 2026)
  ["body", /^You are the project manager for project "(.+)"$/, (m) => `आप प्रोजेक्ट "${m[1]}" के प्रोजेक्ट मैनेजर हैं`],
  ["body", /^You are the sales person for project "(.+)"$/, (m) => `आप प्रोजेक्ट "${m[1]}" के सेल्स पर्सन हैं`],
  ["body", /^You are on the team for project "(.+)"$/, (m) => `आप प्रोजेक्ट "${m[1]}" की टीम में हैं`],
  ["body", /^You are on the AMC for (.+)$/, (m) => `आप ${m[1]} के AMC पर हैं`],
];

function translate(field, text) {
  if (!text) {
    return text;
  }

  for (const [patternField, pattern, render] of PATTERNS) {
    if (patternField !== field) continue;
    const match = String(text).match(pattern);
    if (match) return render(match);
  }

  return text;
}

/** `{ ...notification, title, body, message }` in the app's language. */
export function localizeNotification(notification) {
  if (!notification || !isHindi()) {
    return notification;
  }

  const localized = { ...notification };

  if ("title" in notification) localized.title = translate("title", notification.title);
  if ("body" in notification) localized.body = translate("body", notification.body);
  if ("message" in notification) localized.message = translate("body", notification.message);

  return localized;
}
