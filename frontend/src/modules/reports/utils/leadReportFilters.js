const DAY = "YYYY-MM-DD";

/** The lead detailed report's filters as the API wants them — only those that are set. */
export function buildLeadReportFilters({ range, source, status, owner }) {
  return {
    ...(range ? { from: range[0].format(DAY), to: range[1].format(DAY) } : {}),
    ...(source ? { source } : {}),
    ...(status ? { status } : {}),
    ...(owner ? { owner } : {}),
  };
}
