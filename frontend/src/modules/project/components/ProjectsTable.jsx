import { Tag } from "antd";
import { formatAmount, formatDay } from "../../expense/constants/expense.constants";
import { PROJECT_STATUS_COLORS, PROJECT_STATUS_LABELS } from "../projectMoney";
import MoneyTable from "./MoneyTable";

const amountSet = (project) => project.baseAmount != null;
const statusLabel = (project) => PROJECT_STATUS_LABELS[project.status] || project.status;

const money = (key, title, { needsAmount, isDanger = () => false } = {}) => ({
  key,
  title,
  total: true,
  value: (project) => project.money?.[key],
  render: (project) => {
    // A project made from a contract has no amount yet: say so, not "₹0 pending".
    if (needsAmount && !amountSet(project)) return <span className="font-normal text-ink-500">{needsAmount}</span>;
    return <span className={isDanger(project.money || {}) ? "font-semibold text-danger-fg" : ""}>{formatAmount(project.money?.[key])}</span>;
  },
});

const ABOUT = [
  {
    key: "name",
    title: "Project",
    value: (project) => project.name,
    render: (project) => (
      <>
        <span className="block">{project.name}</span>
        <span className="block text-xs font-normal text-ink-500">
          {[project.site, project.systemSizeKw ? `${project.systemSizeKw} kW` : null].filter(Boolean).join(" · ")}
        </span>
      </>
    ),
  },
  { key: "customer", title: "Customer", value: (project) => project.customerId?.companyName },
  {
    key: "status",
    title: "Status",
    value: statusLabel,
    render: (project) => (
      <Tag className="!me-0" color={PROJECT_STATUS_COLORS[project.status]}>
        {statusLabel(project)}
      </Tag>
    ),
  },
];
const MONEY = [
  money("total", "Total (with GST)", { needsAmount: "Amount not set" }),
  money("received", "Received"),
  money("pending", "Pending", { needsAmount: "—", isDanger: (figures) => figures.overdue }),
  money("expenses", "Expenses"),
  money("profit", "Profit", { isDanger: (figures) => figures.profit < 0 }),
];
const PEOPLE = [
  { key: "pm", title: "PM", value: (project) => project.projectManagerId?.name },
  { key: "sales", title: "Sales", value: (project) => project.salesPersonId?.name },
];
const DUE = {
  key: "due",
  title: "Due date",
  value: (project) => project.money?.dueDate,
  render: (project) => (
    <span className="whitespace-nowrap">
      {formatDay(project.money?.dueDate)}
      {project.money?.overdue && <span className="block text-xs font-semibold text-danger-fg">Overdue</span>}
    </span>
  ),
};

/**
 * Projects as rows (owner, 15 Dec 2026): the Projects page and Payments,
 * project-wise. The server sends no money to people who may not see it; then
 * the money columns and the totals are not there either.
 */
function ProjectsTable({ projects }) {
  const hasMoney = projects.some((project) => project.money);
  const columns = hasMoney ? [...ABOUT, ...MONEY, ...PEOPLE, DUE] : [...ABOUT, ...PEOPLE];
  return <MoneyTable rows={projects} idOf={(project) => project._id} linkTo={(project) => `/projects/${project._id}`} columns={columns} secondIsSubtitle />;
}

export default ProjectsTable;
