import { Tag } from "antd";
import { statusTagColor, statusTone } from "../../theme/status";

/**
 * A status pill whose colour comes from the one mapping (theme/status.js), so
 * "Approved" or "Overdue" look the same on every page. `domain` is a key of
 * STATUS_TONES (lead, leave, expense, complaint, visit, live, …).
 */
export function StatusTag({ domain, status, children, ...rest }) {
  return (
    <Tag color={statusTagColor(domain, status)} bordered {...rest}>
      {children ?? status}
    </Tag>
  );
}

/** A small filled dot in the status's solid colour, with optional label. */
export function StatusDot({ domain, status, color, label, className = "" }) {
  const fill = color || statusTone(domain, status).solid;
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <span aria-hidden className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: fill }} />
      {label && <span>{label}</span>}
    </span>
  );
}

export default StatusTag;
