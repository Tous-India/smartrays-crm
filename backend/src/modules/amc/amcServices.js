/**
 * The services an AMC can include (owner, 15 Dec 2026) — panel cleaning was
 * the only one before. Each included service has its own visits per year; 0 is
 * "on call": included, but never scheduled (Breakdown support).
 */
export const AMC_SERVICE_LABELS = {
  panel_cleaning: "Panel cleaning",
  preventive_maintenance: "Preventive maintenance / inspection",
  inverter_check: "Inverter check",
  earthing_wiring_check: "Earthing & wiring check",
  generation_report: "Generation report",
  breakdown_support: "Breakdown support",
  net_meter_support: "Net-meter support",
  other: "Other",
};

export const AMC_SERVICE_TYPES = Object.keys(AMC_SERVICE_LABELS);

/** What people read: "Other" goes by its own note. */
export function amcServiceLabel({ type, note }) {
  return (type === "other" && note) || AMC_SERVICE_LABELS[type] || "Other";
}

/**
 * An AMC's services. A record saved before 15 Dec 2026 has no
 * `servicesIncluded`: it reads as panel cleaning at its cleanings per year.
 * That default lives only here — it is never written to the record.
 */
export function includedServices(amc) {
  if (amc.servicesIncluded?.length) {
    return amc.servicesIncluded;
  }
  return [{ type: "panel_cleaning", visitsPerYear: amc.cleaningsPerYear ?? null, staffId: null, note: "" }];
}
