import SectionCard from "../../../components/ui/SectionCard";

/**
 * Shared shell every dashboard widget renders through — loading (skeleton),
 * error and empty states look identical across widgets, and a widget's own
 * fetch failing only ever replaces THIS card's body, never the page.
 *
 * UI redesign 2026-12: now the design system's `SectionCard` (white card,
 * soft border and shadow, 15 px semibold title, optional icon/subtitle and a
 * header action). Same props and the same words as before ("Couldn't load
 * this widget", "No data yet"), so every widget and its tests are unchanged.
 */
function WidgetCard({ title, subtitle, icon, extra, isLoading, error, onRetry, isEmpty, emptyDescription = "No data yet", children, className = "", ...rest }) {
  return (
    <SectionCard
      title={title}
      subtitle={subtitle}
      icon={icon}
      extra={extra}
      isLoading={isLoading}
      error={error ? "Couldn't load this widget" : null}
      onRetry={onRetry}
      isEmpty={isEmpty}
      emptyTitle={emptyDescription}
      className={`app-dashboard-widget-card ${className}`}
      {...rest}
    >
      {children}
    </SectionCard>
  );
}

export default WidgetCard;
