// Site survey (11 Dec 2026, owner's brief part 5). Stored values mirror
// backend/src/modules/siteSurvey/siteSurvey.model.js; every label is in
// English AND Hindi, because field staff fill the form.

/** One label, both languages: "English / हिंदी". */
export function bilingual({ en, hi }) {
  return `${en} / ${hi}`;
}

export const SURVEY_FIELD_LABELS = {
  surveyDate: { en: "Date of survey", hi: "सर्वे की तारीख" },
  sanctionedLoadKw: { en: "Sanctioned load (kW)", hi: "स्वीकृत लोड (kW)" },
  systemType: { en: "System type", hi: "सिस्टम का प्रकार" },
  backupRequired: { en: "Backup required?", hi: "बैकअप चाहिए?" },
  batteryType: { en: "Battery", hi: "बैटरी" },
  criticalLoad: { en: "Critical load", hi: "ज़रूरी लोड" },
  customerName: { en: "Customer name", hi: "ग्राहक का नाम" },
  email: { en: "Email", hi: "ईमेल" },
  mobile: { en: "Mobile", hi: "मोबाइल" },
  mobile2: { en: "Mobile 2", hi: "दूसरा मोबाइल" },
  billingAddress: { en: "Billing address", hi: "बिलिंग पता" },
  shippingSameAsBilling: { en: "Same as billing", hi: "बिलिंग पते जैसा" },
  shippingAddress: { en: "Shipping address", hi: "डिलीवरी पता" },
  areaAvailable: { en: "Area available", hi: "उपलब्ध जगह" },
  proposedCapacityKw: { en: "Proposed capacity (kW)", hi: "प्रस्तावित क्षमता (kW)" },
  netMeterRequired: { en: "Net meter required?", hi: "नेट मीटर चाहिए?" },
  discom: { en: "Discom", hi: "बिजली कंपनी" },
  discomOther: { en: "Discom name", hi: "बिजली कंपनी का नाम" },
  plantType: { en: "Plant", hi: "प्लांट" },
  roofPhoto: { en: "Roof photo", hi: "छत की फोटो" },
  specialInstruction: { en: "Special instruction", hi: "विशेष निर्देश" },
};

export const SYSTEM_TYPE_OPTIONS = [
  { value: "on_grid", en: "On-grid", hi: "ऑन-ग्रिड" },
  { value: "off_grid", en: "Off-grid", hi: "ऑफ-ग्रिड" },
  { value: "hybrid", en: "Hybrid", hi: "हाइब्रिड" },
];

export const BATTERY_TYPE_OPTIONS = [
  { value: "lead_acid", en: "Lead acid", hi: "लेड एसिड" },
  { value: "lithium", en: "Lithium", hi: "लिथियम" },
];

export const DISCOM_OPTIONS = [
  { value: "uhbvn", en: "UHBVN", hi: "UHBVN" },
  { value: "dhbvn", en: "DHBVN", hi: "DHBVN" },
  { value: "other", en: "Others", hi: "अन्य" },
];

export const PLANT_TYPE_OPTIONS = [
  { value: "domestic", en: "Domestic", hi: "घरेलू" },
  { value: "commercial", en: "Commercial", hi: "व्यावसायिक" },
  { value: "industrial", en: "Industrial", hi: "औद्योगिक" },
];

export const YES_NO_OPTIONS = [
  { value: true, en: "Yes", hi: "हाँ" },
  { value: false, en: "No", hi: "नहीं" },
];

/** The English word for a stored value — for lists and read-only views. */
export function optionLabel(options, value) {
  const option = options.find((item) => item.value === value);
  return option ? option.en : null;
}
