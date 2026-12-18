import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import dayjs from "dayjs";
import { App, Button, DatePicker, Form, Input, InputNumber, Modal, Popconfirm, Result, Select, Table, Tag } from "antd";
import { ArrowLeftOutlined, DeleteOutlined, EditOutlined, PlusOutlined } from "@ant-design/icons";
import PageHeader from "../../../components/ui/PageHeader";
import { ErrorState } from "../../../components/ui/SectionCard";
import { usePermission } from "../../../hooks/usePermission";
import { useAssignedWork } from "../../../hooks/useAssignedWork";
import useSessionStore from "../../../store/sessionStore";
import { EXPENSE_CATEGORIES, PAYMENT_MODES, formatAmount, formatDay } from "../../expense/constants/expense.constants";
import { PaymentMethod, ProofInput, ProofLink } from "../../payment/components/PaymentProof";
import { paymentErrorMessage } from "../../payment/utils/paymentRequest";
import { useRequestKeys } from "../../../utils/requestKey";
import { addProjectExpense, addProjectReceipt, deleteProject, getProject } from "../api/projectApi";
import { PROJECT_STATUS_COLORS, PROJECT_STATUS_LABELS, gstSummary } from "../projectMoney";
import ProjectFormModal from "./ProjectFormModal";

const CATEGORY_LABEL = Object.fromEntries(EXPENSE_CATEGORIES.map((category) => [category.value, category.label]));

/** Add money received, or a project expense: date, amount, method (+ reference and proof, or category). */
function MoneyEntryModal({ kind, projectId, onClose, onSaved }) {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const { keyFor } = useRequestKeys();
  const isExpense = kind === "expense";

  async function handleSave() {
    const values = await form.validateFields();
    const payload = { ...values, date: values.date.format("YYYY-MM-DD") };
    const options = { requestKey: keyFor(payload) };
    setSaving(true);
    try {
      const response = isExpense ? await addProjectExpense(projectId, payload, options) : await addProjectReceipt(projectId, payload, options);
      message.success(isExpense ? "Expense added" : "Payment added");
      onSaved(response.data.data);
    } catch (error) {
      message.error(isExpense ? error?.response?.data?.message || "Couldn't save" : paymentErrorMessage(error, values.proof));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={Boolean(kind)}
      title={isExpense ? "Add project expense" : "Add money received"}
      okText="Add"
      onOk={handleSave}
      confirmLoading={saving}
      onCancel={onClose}
      destroyOnHidden
    >
      <Form form={form} layout="vertical" className="[&_.ant-form-item]:!mb-4" initialValues={{ date: dayjs() }} data-testid={`money-form-${kind}`}>
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Form.Item name="date" label="Date" rules={[{ required: true }]}>
            <DatePicker className="w-full" format="DD MMM YYYY" />
          </Form.Item>
          <Form.Item name="amount" label="Amount, ₹" rules={[{ required: true, message: "Enter the amount" }]}>
            <InputNumber min={1} className="w-full" data-testid="money-amount" />
          </Form.Item>
          <Form.Item name="paymentMode" label="Payment method" rules={[{ required: true, message: "Pick how it was paid" }]}>
            <Select options={PAYMENT_MODES} placeholder="Cash, UPI…" />
          </Form.Item>
          {!isExpense && (
            <Form.Item name="referenceNo" label="Reference no.">
              <Input maxLength={100} placeholder="UTR or cheque no. (optional)" />
            </Form.Item>
          )}
          {isExpense && (
            <Form.Item name="category" label="Category" rules={[{ required: true, message: "Pick a category" }]}>
              <Select options={EXPENSE_CATEGORIES} placeholder="Material, labour…" />
            </Form.Item>
          )}
          {isExpense && (
            <Form.Item name="paidTo" label="Paid to">
              <Input />
            </Form.Item>
          )}
          {!isExpense && (
            <Form.Item name="proof" label="Upload proof (optional)" className="sm:col-span-2">
              <ProofInput />
            </Form.Item>
          )}
          <Form.Item name="notes" label="Notes" className={isExpense ? "" : "sm:col-span-2"}>
            <Input />
          </Form.Item>
        </div>
      </Form>
    </Modal>
  );
}

function Line({ label, value, strong = false, danger = false }) {
  return (
    <div className="flex justify-between gap-4 py-0.5">
      <span className="text-ink-600">{label}</span>
      <span className={`${strong ? "font-semibold" : ""} ${danger ? "text-danger-fg" : ""}`}>{value}</span>
    </div>
  );
}

/** `/projects/:id` (owner, Part 3, 2026-12-11). */
function ProjectDetailView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { message } = App.useApp();
  const isAdmin = useSessionStore((state) => state.user?.role === "admin");
  const canEdit = usePermission("projects", "edit");
  const canSeeProjects = usePermission("projects", "view");
  const canCreate = usePermission("projects", "create");
  const canSeeMoney = usePermission("payments", "view");
  // Anyone put on a project opens it; the server still says 404 to others (18 Dec 2026).
  const assigned = useAssignedWork();
  const canView = (canSeeProjects && (canCreate || canSeeMoney)) || assigned.counts.projects > 0;
  const canReceive = usePermission("payments", "create");
  const canSpend = usePermission("expenses", "record");
  const [project, setProject] = useState(null);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(false);
  const [entry, setEntry] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const response = await getProject(id);
      setProject(response.data.data);
    } catch (loadError) {
      setError(loadError);
    }
  }, [id]);

  useEffect(() => {
    if (canView) load();
  }, [canView, load]);

  async function handleDelete() {
    try {
      await deleteProject(id);
      message.success("Project deleted");
      navigate("/projects");
    } catch (deleteError) {
      message.error(deleteError?.response?.data?.message || "Couldn't delete the project");
    }
  }

  if (!canView) {
    if (assigned.isLoading) return null;
    return <Result status="403" title="Not authorized" subTitle="You do not have permission to see projects." />;
  }
  if (error) {
    return <ErrorState message={error?.response?.status === 404 ? "Project not found" : "Couldn't load the project"} onRetry={load} />;
  }
  if (!project) {
    return <div className="py-10 text-center text-ink-500">Loading…</div>;
  }

  const money = project.money;

  return (
    <div>
      <Link to="/projects" className="mb-2 inline-flex items-center gap-1 text-sm">
        <ArrowLeftOutlined /> All projects
      </Link>
      <PageHeader
        className="max-sm:[&>div:first-child]:basis-full"
        title={project.name}
        description={[project.customerId?.companyName, project.site, project.systemSizeKw ? `${project.systemSizeKw} kW` : null]
          .filter(Boolean)
          .join(" · ")}
        extra={
          <div className="flex flex-wrap gap-2">
            {canEdit && (
              <Button icon={<EditOutlined />} onClick={() => setEditing(true)} data-testid="edit-project">
                Edit
              </Button>
            )}
            {isAdmin && (
              <Popconfirm
                title={`Delete ${project.name}?`}
                description="It leaves the Projects list. Its payments and expenses stay. You can restore it from Deleted items."
                okText="Delete"
                okButtonProps={{ danger: true }}
                onConfirm={handleDelete}
              >
                <Button danger icon={<DeleteOutlined />} data-testid="delete-project">
                  Delete
                </Button>
              </Popconfirm>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-lg border border-ink-200 bg-white p-4 text-sm" data-testid="project-money">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Tag color={PROJECT_STATUS_COLORS[project.status]}>{PROJECT_STATUS_LABELS[project.status] || project.status}</Tag>
            <Tag>One-time</Tag>
            <span className="text-ink-500">PM: {project.projectManagerId?.name || "—"}</span>
            <span className="text-ink-500">Sales: {project.salesPersonId?.name || "—"}</span>
          </div>
          <Line label="Base amount (before GST)" value={formatAmount(money.base)} />
          {gstSummary(project.gst) !== "—" && <div className="text-xs text-ink-500">{gstSummary(project.gst)}</div>}
          {money.lines.map((line) => (
            <Line key={line.label} label={`GST ${line.label} on ${formatAmount(line.base)}`} value={formatAmount(line.tax)} />
          ))}
          <Line label="Total with GST" value={formatAmount(money.total)} strong />
          <div className="my-2 border-t border-ink-100" />
          <Line label="Received" value={formatAmount(money.received)} />
          <Line
            label={money.dueDate ? `Pending (due ${formatDay(money.dueDate)})` : "Pending"}
            value={formatAmount(money.pending)}
            strong
            danger={money.overdue}
          />
          {money.overdue && <div className="text-xs font-semibold text-danger-fg">Overdue — follow up the payment.</div>}
          <Line label="Expenses" value={formatAmount(money.expenses)} />
          <Line label="Profit (received − expenses)" value={formatAmount(money.profit)} strong danger={money.profit < 0} />
          {project.notes && <p className="mb-0 mt-2 text-ink-600">{project.notes}</p>}
        </section>

        <div className="flex min-w-0 flex-col gap-4">
          <section className="rounded-lg border border-ink-200 bg-white p-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="m-0 text-base font-semibold">Money received</h3>
              {canReceive && (
                <Button size="small" icon={<PlusOutlined />} onClick={() => setEntry("receipt")} data-testid="add-receipt">
                  Add
                </Button>
              )}
            </div>
            <Table
              size="small"
              rowKey="_id"
              pagination={false}
              scroll={{ x: "max-content" }}
              dataSource={project.receipts}
              locale={{ emptyText: "Nothing received yet" }}
              columns={[
                { title: "Date", dataIndex: "date", render: formatDay },
                { title: "Amount", dataIndex: "amount", align: "right", render: formatAmount },
                { title: "Method", key: "method", render: (_, receipt) => <PaymentMethod payment={receipt} /> },
                { title: "Proof", key: "proof", render: (_, receipt) => <ProofLink payment={receipt} /> },
                { title: "Notes", dataIndex: "notes", render: (notes) => notes || "" },
              ]}
            />
          </section>

          <section className="rounded-lg border border-ink-200 bg-white p-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="m-0 text-base font-semibold">Project expenses</h3>
              {canSpend && (
                <Button size="small" icon={<PlusOutlined />} onClick={() => setEntry("expense")} data-testid="add-expense">
                  Add
                </Button>
              )}
            </div>
            <Table
              size="small"
              rowKey="_id"
              pagination={false}
              dataSource={project.expenses}
              locale={{ emptyText: "No expenses yet" }}
              columns={[
                { title: "Date", dataIndex: "date", render: formatDay },
                { title: "Category", dataIndex: "category", render: (category) => CATEGORY_LABEL[category] || category },
                { title: "Amount", dataIndex: "amount", align: "right", render: formatAmount },
                { title: "Paid to", dataIndex: "paidTo", render: (paidTo) => paidTo || "" },
              ]}
            />
          </section>
        </div>
      </div>

      <ProjectFormModal
        open={editing}
        project={project}
        onClose={() => setEditing(false)}
        onSaved={(saved) => {
          setEditing(false);
          setProject(saved);
        }}
      />
      {/* Keyed by kind: a fresh, empty form each time (owner walk-through,
          11 Dec 2026 — the expense form opened with the last receipt filled in). */}
      <MoneyEntryModal
        key={entry || "closed"}
        kind={entry}
        projectId={project._id}
        onClose={() => setEntry(null)}
        onSaved={(saved) => {
          setEntry(null);
          setProject(saved);
        }}
      />
    </div>
  );
}

export default ProjectDetailView;
