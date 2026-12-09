import { Link } from "react-router-dom";
import { Skeleton } from "antd";
import { ArrowDownOutlined, ArrowUpOutlined, RightOutlined } from "@ant-design/icons";

const ICON_TONES = {
  navy: "bg-navy-50 text-navy-700",
  green: "bg-leaf-50 text-leaf-700",
  danger: "bg-danger-bg text-danger-fg",
  warning: "bg-warning-bg text-warning-fg",
  info: "bg-info-bg text-info-fg",
  accent: "bg-accent-bg text-accent-fg",
};

/**
 * Dashboard KPI tile: icon, label, big number, and the change against the
 * previous period. `goodWhen` says which direction is good ("up" for Money In,
 * "down" for Money Out/complaints), so the change is coloured by meaning, not
 * by sign. `highlight` adds a coloured line under the value (e.g. "3 overdue").
 */
function KpiCard({ icon, iconTone = "navy", label, value, delta, deltaSuffix = "vs last period", goodWhen = "up", highlight, highlightTone = "danger", caption, to, isLoading, error, testId }) {
  let change = null;
  if (typeof delta === "number" && Number.isFinite(delta)) {
    const up = delta > 0;
    const flat = delta === 0;
    const good = flat ? null : goodWhen === "up" ? up : !up;
    const cls = good === null ? "text-ink-500" : good ? "text-success-fg" : "text-danger-fg";
    change = (
      <span className={`inline-flex items-center gap-1 text-xs font-medium ${cls}`}>
        {!flat && (up ? <ArrowUpOutlined /> : <ArrowDownOutlined />)}
        {flat ? "No change" : `${Math.abs(delta).toLocaleString("en-IN", { maximumFractionDigits: 0 })}%`}
        <span className="font-normal text-ink-500">{deltaSuffix}</span>
      </span>
    );
  }

  const content = (
    <div className="flex h-full flex-col gap-3 rounded-xl border border-ink-200 bg-white p-4 shadow-card transition-shadow group-hover:shadow-raised sm:p-5" data-testid={testId}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-ink-600">{label}</span>
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-base ${ICON_TONES[iconTone] || ICON_TONES.navy}`}>{icon}</span>
      </div>
      {isLoading ? (
        <Skeleton active title={{ width: "60%" }} paragraph={{ rows: 1, width: "80%" }} />
      ) : error ? (
        <div className="text-sm text-danger-fg" role="alert">Couldn't load</div>
      ) : (
        <div className="flex flex-col gap-1">
          <div className="text-[26px] font-semibold leading-8 tracking-tight text-ink-900 tabular-nums">{value}</div>
          <div className="flex min-h-5 flex-wrap items-center gap-x-3 gap-y-1">
            {change}
            {caption && <span className="text-xs text-ink-500">{caption}</span>}
            {highlight && (
              <span className={`text-xs font-medium ${highlightTone === "danger" ? "text-danger-fg" : highlightTone === "warning" ? "text-warning-fg" : "text-ink-600"}`}>{highlight}</span>
            )}
          </div>
        </div>
      )}
      {to && (
        <span className="mt-auto inline-flex items-center gap-1 text-xs font-medium text-navy-700 opacity-80 group-hover:opacity-100">
          View <RightOutlined className="text-[10px]" />
        </span>
      )}
    </div>
  );

  return to ? (
    <Link to={to} className="group block h-full !text-inherit" aria-label={label}>
      {content}
    </Link>
  ) : (
    <div className="group h-full">{content}</div>
  );
}

export default KpiCard;
