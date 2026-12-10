/**
 * Every word on the /app page, Hindi and English (2026-12-10). Simple Hindi;
 * the words people see on their phone (Install, Settings, Chrome, Play
 * Protect, Allow) stay in English, because that is what the phone shows.
 */
export const TEXT = {
  en: {
    title: "Smartrays app",
    subtitle: "For Smartrays staff: attendance, work, leave and expenses on your phone.",
    download: "Download Smartrays app",
    downloadNote: "Android 7 or newer",
    oldPhone: "Very old phone? Download the version for older phones",
    oldPhoneShort: "Version for older phones",
    iphoneTitle: "Android only for now",
    iphoneText: "The Smartrays app is not available for iPhone yet. Please use the CRM in the browser.",
    loading: "Loading…",
    missing: "The download is not available right now. Please ask the office.",
    version: "Version",
    size: "Size",
    released: "Released",
    qrTitle: "Scan to open this page",
    qrText: "Show this on the office screen. Staff scan it with the phone camera.",
    stepsTitle: "How to install",
    stepsIntro: "It takes about 2 minutes. Do it once; the app updates from this page.",
    batteryTitle: "Battery settings for your phone brand",
    batteryIntro: "So that attendance and location keep working when the phone is locked, let Smartrays run in the background. The app asks for this itself; on these brands also do the steps below.",
    batteryMore: "Other brands: dontkillmyapp.com",
    verifyTitle: "Check the file (optional)",
    verifyText: "The SHA-256 of the file you download must match this:",
    copy: "Copy",
    copied: "Copied",
    openCrm: "Open the CRM",
    language: "भाषा: हिन्दी",
  },
  hi: {
    title: "Smartrays ऐप",
    subtitle: "Smartrays स्टाफ़ के लिए: हाज़िरी, काम, छुट्टी और ख़र्च — सब फ़ोन पर।",
    download: "Smartrays ऐप डाउनलोड करें",
    downloadNote: "Android 7 या नया फ़ोन",
    oldPhone: "बहुत पुराना फ़ोन है? पुराने फ़ोन वाला वर्ज़न डाउनलोड करें",
    oldPhoneShort: "पुराने फ़ोन वाला वर्ज़न",
    iphoneTitle: "अभी सिर्फ़ Android के लिए",
    iphoneText: "Smartrays ऐप अभी iPhone पर नहीं है। ब्राउज़र में CRM इस्तेमाल करें।",
    loading: "लोड हो रहा है…",
    missing: "डाउनलोड अभी उपलब्ध नहीं है। ऑफ़िस से पूछें।",
    version: "वर्ज़न",
    size: "साइज़",
    released: "जारी",
    qrTitle: "यह पेज खोलने के लिए स्कैन करें",
    qrText: "इसे ऑफ़िस की स्क्रीन पर दिखाएँ। स्टाफ़ फ़ोन के कैमरे से स्कैन करे।",
    stepsTitle: "इंस्टॉल कैसे करें",
    stepsIntro: "लगभग 2 मिनट लगते हैं। एक बार करना है; नया वर्ज़न इसी पेज से मिलेगा।",
    batteryTitle: "आपके फ़ोन की कंपनी के लिए बैटरी सेटिंग",
    batteryIntro: "फ़ोन लॉक होने पर भी हाज़िरी और लोकेशन चलती रहे, इसके लिए Smartrays को बैकग्राउंड में चलने दें। ऐप ख़ुद पूछता है; इन कंपनियों के फ़ोन पर नीचे वाले स्टेप भी करें।",
    batteryMore: "दूसरी कंपनियाँ: dontkillmyapp.com",
    verifyTitle: "फ़ाइल जाँचें (ज़रूरी नहीं)",
    verifyText: "डाउनलोड की गई फ़ाइल का SHA-256 यही होना चाहिए:",
    copy: "कॉपी",
    copied: "कॉपी हो गया",
    openCrm: "CRM खोलें",
    language: "Language: English",
  },
};

/** The install steps; `image` is a picture in /app/steps/. */
export const STEPS = [
  {
    image: "1-download.png",
    en: { title: "Download", text: "Tap “Download Smartrays app” above. If Chrome asks, tap Download (or “Download anyway”)." },
    hi: { title: "डाउनलोड", text: "ऊपर “Smartrays ऐप डाउनलोड करें” दबाएँ। Chrome पूछे तो Download (या “Download anyway”) दबाएँ।" },
  },
  {
    image: "2-open.png",
    en: { title: "Open the file", text: "When the download finishes, tap Open. (Or open Smartrays.apk from Downloads.)" },
    hi: { title: "फ़ाइल खोलें", text: "डाउनलोड पूरा होने पर Open दबाएँ। (या Downloads में Smartrays.apk खोलें।)" },
  },
  {
    image: "3-unknown-apps.png",
    en: { title: "Allow “Install unknown apps”", text: "If the phone says it is not allowed, tap Settings, turn on “Allow from this source” for Chrome, then go back." },
    hi: { title: "“Install unknown apps” की अनुमति दें", text: "अगर फ़ोन कहे कि अनुमति नहीं है, तो Settings दबाएँ, Chrome के लिए “Allow from this source” चालू करें, फिर पीछे जाएँ।" },
  },
  {
    image: "4-install.png",
    en: { title: "Install", text: "Tap Install and wait a few seconds." },
    hi: { title: "इंस्टॉल", text: "Install दबाएँ और कुछ सेकंड रुकें।" },
  },
  {
    image: "5-play-protect.png",
    en: { title: "If Play Protect warns", text: "Google Play Protect may say the app is unknown, because it is not from the Play Store. Tap “More details”, then “Install anyway”." },
    hi: { title: "अगर Play Protect चेतावनी दे", text: "Google Play Protect कह सकता है कि ऐप अनजान है, क्योंकि यह Play Store से नहीं है। “More details” दबाएँ, फिर “Install anyway”।" },
  },
  {
    image: "6-sign-in.png",
    en: { title: "Open and sign in", text: "Tap Open. Sign in with your CRM email and password." },
    hi: { title: "खोलें और साइन इन करें", text: "Open दबाएँ। CRM वाले ईमेल और पासवर्ड से साइन इन करें।" },
  },
  {
    image: "7-permissions.png",
    en: { title: "Allow camera, location and notifications", text: "The app's setup asks one by one. Allow the camera, choose “Allow all the time” for location, and allow notifications." },
    hi: { title: "कैमरा, लोकेशन और नोटिफ़िकेशन की अनुमति दें", text: "ऐप का सेटअप एक-एक करके पूछता है। कैमरा Allow करें, लोकेशन के लिए “Allow all the time” चुनें, और नोटिफ़िकेशन Allow करें।" },
  },
  {
    image: "8-battery.png",
    en: { title: "Battery", text: "When the app asks to run in the background, tap Allow. Then do your phone brand's step below." },
    hi: { title: "बैटरी", text: "जब ऐप बैकग्राउंड में चलने की अनुमति माँगे, Allow दबाएँ। फिर नीचे अपने फ़ोन की कंपनी वाला स्टेप करें।" },
  },
];

/** Per-brand battery steps (menu names as the phones show them, in English). */
export const BATTERY_BRANDS = [
  {
    brand: "Xiaomi / Redmi / POCO",
    en: "Settings → Apps → Manage apps → Smartrays → Battery saver → No restrictions. Also turn on Autostart.",
    hi: "Settings → Apps → Manage apps → Smartrays → Battery saver → No restrictions. Autostart भी चालू करें।",
  },
  {
    brand: "Samsung",
    en: "Settings → Battery → Background usage limits → Never sleeping apps → add Smartrays. In Settings → Apps → Smartrays → Battery, choose Unrestricted.",
    hi: "Settings → Battery → Background usage limits → Never sleeping apps → Smartrays जोड़ें। Settings → Apps → Smartrays → Battery में Unrestricted चुनें।",
  },
  {
    brand: "Vivo / iQOO",
    en: "Settings → Battery → Background power consumption management → Smartrays → Allow. Also Settings → Apps → Autostart → Smartrays on.",
    hi: "Settings → Battery → Background power consumption management → Smartrays → Allow। Settings → Apps → Autostart → Smartrays भी चालू करें।",
  },
  {
    brand: "Oppo / Realme",
    en: "Settings → Apps → App management → Smartrays → Battery usage → turn on “Allow background activity” and “Allow auto launch”.",
    hi: "Settings → Apps → App management → Smartrays → Battery usage → “Allow background activity” और “Allow auto launch” चालू करें।",
  },
  {
    brand: "OnePlus",
    en: "Settings → Apps → Smartrays → Battery → Unrestricted (older phones: Battery optimization → Don't optimize).",
    hi: "Settings → Apps → Smartrays → Battery → Unrestricted (पुराने फ़ोन: Battery optimization → Don't optimize)।",
  },
  {
    brand: "Motorola / Nokia / others",
    en: "Settings → Apps → Smartrays → Battery → Unrestricted (or “Not optimized”).",
    hi: "Settings → Apps → Smartrays → Battery → Unrestricted (या “Not optimized”)।",
  },
];
