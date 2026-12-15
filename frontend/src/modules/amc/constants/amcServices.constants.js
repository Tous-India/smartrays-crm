/**
 * The services an AMC can include (owner, 15 Dec 2026). Mirrors
 * backend/src/modules/amc/amcServices.js. `usualVisits` only pre-fills the
 * form when a service is ticked; 0 means on call, never scheduled.
 */
export const AMC_SERVICES = [
  { type: "panel_cleaning", label: "Panel cleaning", usualVisits: 4 },
  { type: "preventive_maintenance", label: "Preventive maintenance / inspection", usualVisits: 2 },
  { type: "inverter_check", label: "Inverter check", usualVisits: 2 },
  { type: "earthing_wiring_check", label: "Earthing & wiring check", usualVisits: 1 },
  { type: "generation_report", label: "Generation report", usualVisits: 12 },
  { type: "breakdown_support", label: "Breakdown support", usualVisits: 0 },
  { type: "net_meter_support", label: "Net-meter support", usualVisits: 0 },
  { type: "other", label: "Other", usualVisits: 1 },
];

/** "4 visits a year", "On call", or "Visits not set". */
export function visitsText(visitsPerYear) {
  if (visitsPerYear == null) return "Visits not set";
  if (visitsPerYear === 0) return "On call";
  return visitsPerYear === 1 ? "1 visit a year" : `${visitsPerYear} visits a year`;
}

/** Everyone who does something on this AMC, each name once. */
export function amcStaffNames(amc) {
  const names = [...(amc.cleaningStaff || []).map((person) => person.name), ...(amc.servicesIncluded || []).map((item) => item.staffName)];
  return [...new Set(names.filter(Boolean))];
}

export const AMC_VISIT_STATUS_LABELS = {
  completed: "Done",
  todo: "To do",
  overdue: "Overdue",
  planned: "Planned",
};

/** The form's `services` value (AmcServicesField) to and from what the server stores. */
export function toServicesPayload(services = {}) {
  return AMC_SERVICES.filter(({ type }) => services[type]?.included).map(({ type }) => ({
    type,
    visitsPerYear: services[type].visitsPerYear ?? null,
    staffId: services[type].staffId ?? null,
    note: type === "other" ? (services[type].note || "").trim() : "",
  }));
}

export function toServicesFormValue(servicesIncluded = []) {
  return Object.fromEntries(
    servicesIncluded.map((item) => [
      item.type,
      { included: true, visitsPerYear: item.visitsPerYear, staffId: item.staffId ? String(item.staffId) : undefined, note: item.note },
    ])
  );
}
