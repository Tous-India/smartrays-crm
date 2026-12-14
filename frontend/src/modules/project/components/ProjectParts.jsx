import { Link } from "react-router-dom";
import { Segmented, Select, Tag } from "antd";
import useUserDirectory from "../../../hooks/useUserDirectory";
import { formatAmount, formatDay } from "../../expense/constants/expense.constants";
import { PROJECT_STATUS_COLORS, PROJECT_STATUS_LABELS } from "../projectMoney";
import { STATUS_FILTERS } from "../useProjectList";

/** One project as a card: who, where, and its money at a glance. */
export function ProjectCard({ project }) {
  const money = project.money || {};
  const amountSet = project.baseAmount != null;
  return (
    <Link
      to={`/projects/${project._id}`}
      className="block rounded-lg border border-ink-200 bg-white p-3 text-ink-900 transition hover:border-brand-400 hover:shadow-sm"
      data-testid={`project-card-${project._id}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate font-semibold">{project.name}</div>
          <div className="truncate text-xs text-ink-500">
            {[project.customerId?.companyName, project.site, project.systemSizeKw ? `${project.systemSizeKw} kW` : null]
              .filter(Boolean)
              .join(" · ")}
          </div>
        </div>
        <Tag className="!me-0" color={PROJECT_STATUS_COLORS[project.status]}>
          {PROJECT_STATUS_LABELS[project.status] || project.status}
        </Tag>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-sm sm:grid-cols-4">
        {/* A project made from a contract has no amount yet: say so, not "₹0 pending" (audit 15 Dec 2026). */}
        <Figure label="Total (with GST)" value={amountSet ? formatAmount(money.total) : "Amount not set"} />
        <Figure label="Received" value={formatAmount(money.received)} />
        <Figure label="Pending" value={amountSet ? formatAmount(money.pending) : "—"} danger={money.overdue} />
        <Figure label="Profit" value={formatAmount(money.profit)} danger={money.profit < 0} />
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 text-xs text-ink-500">
        <span>PM: {project.projectManagerId?.name || "—"}</span>
        <span>Sales: {project.salesPersonId?.name || "—"}</span>
        {money.dueDate && money.pending > 0 && (
          <span className={money.overdue ? "font-semibold text-danger-fg" : ""}>
            {money.overdue ? "Overdue since" : "Due"} {formatDay(money.dueDate)}
          </span>
        )}
      </div>
    </Link>
  );
}

function Figure({ label, value, danger = false }) {
  return (
    <div>
      <div className="text-[11px] text-ink-500">{label}</div>
      <div className={danger ? "font-semibold text-danger-fg" : "font-semibold"}>{value}</div>
    </div>
  );
}

/** Shared filter row: status, sales person, project manager. */
export function ProjectFilters({ filters, onChange, showStatus = true }) {
  const { users } = useUserDirectory();
  const staff = users.filter((user) => user.role !== "customer").map((user) => ({ value: user._id, label: user.name }));
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2" data-testid="project-filters">
      {showStatus && (
        <Segmented value={filters.status} onChange={(status) => onChange({ ...filters, status })} options={STATUS_FILTERS} />
      )}
      <Select
        allowClear
        showSearch
        optionFilterProp="label"
        placeholder="Sales person"
        className="w-44"
        value={filters.salesPersonId || undefined}
        onChange={(salesPersonId) => onChange({ ...filters, salesPersonId })}
        options={staff}
      />
      <Select
        allowClear
        showSearch
        optionFilterProp="label"
        placeholder="Project manager"
        className="w-44"
        value={filters.projectManagerId || undefined}
        onChange={(projectManagerId) => onChange({ ...filters, projectManagerId })}
        options={staff}
      />
    </div>
  );
}
