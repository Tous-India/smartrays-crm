import StatCard from "./StatCard";

/**
 * A KPI tile — since 2026-12-12 (app redesign v2) the plain StatCard: the
 * number and its label, like the web dashboard, no coloured icon. `icon` and
 * `tone` are accepted for old callers and no longer drawn.
 */
function KpiCard({ label, value, hint, hintTone, isLoading, error, onPress, testID }) {
  return <StatCard label={label} value={value} hint={hint} hintTone={hintTone} isLoading={isLoading} error={error} onPress={onPress} testID={testID} />;
}

export default KpiCard;
