import SectionCard from "../../../components/ui/SectionCard";

/**
 * Shared presentational shell every analytics chart section renders
 * through — the same loading/error/empty-state contract as the Dashboard's
 * `WidgetCard`, sized for a full chart instead of a glance-summary card. A
 * section's own fetch failing only ever replaces THIS card's body with an
 * inline error, never anything else on the page.
 *
 * UI redesign 2026-12: now the design system's `SectionCard` (skeleton,
 * inline error and calm empty state built in).
 */
function ChartSectionCard({ title, extra, isLoading, error, isEmpty, emptyDescription = "No data yet", children }) {
  return (
    <SectionCard
      title={title}
      extra={extra}
      isLoading={isLoading}
      skeletonRows={5}
      error={error ? "Couldn't load this chart" : null}
      isEmpty={isEmpty}
      emptyTitle={emptyDescription}
    >
      {children}
    </SectionCard>
  );
}

export default ChartSectionCard;
