import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import dayjs from "dayjs";
import { App, Button, Result, Segmented, Space, Switch, Table, Typography } from "antd";
import { EditOutlined, EyeOutlined, PlusOutlined, ReloadOutlined } from "@ant-design/icons";
import PageHeader from "../../../components/ui/PageHeader";
import SectionCard from "../../../components/ui/SectionCard";
import { StatusTag } from "../../../components/ui/StatusTag";
import { usePermission } from "../../../hooks/usePermission";
import { useAssignedWork } from "../../../hooks/useAssignedWork";
import useSessionStore from "../../../store/sessionStore";
import { money } from "../../../utils/currency.utils";
import { listAmc, createAmc, updateAmc, renewAmc, getAmcSettings, saveAmcSettings } from "../api/amcApi";
import { amcStaffNames } from "../constants/amcServices.constants";
import AmcDetailDrawer from "./AmcDetailDrawer";
import AmcFormModal from "./AmcFormModal";
import AmcRenewModal from "./AmcRenewModal";

const { Text } = Typography;

const STATUS_FILTERS = [
  { label: "Active", value: "active" },
  { label: "Ended", value: "expired" },
  { label: "All", value: "all" },
];

/**
 * `/amc` — the AMC tab (owner, 2026-12-11). Every AMC contract the caller can
 * see (scope is the server's), with its dates, amount, services and staff;
 * "View" opens one with its visits per service (2026-12-15). `amc.edit` adds and edits; renewing keeps the old term as
 * history (same modal as the Customer page).
 *
 * The admin also sees the auto-scheduling switch: OFF by default. When ON,
 * the daily job creates each AMC visit (a Service) for its staff a week
 * before it is due, with a push. Renewal reminders to
 * the admin (30 days before the end) are sent either way.
 */
function AmcPage() {
  const { message } = App.useApp();
  const user = useSessionStore((state) => state.user);
  // Staff on an AMC see the ones they are on, without amc.view (18 Dec 2026).
  const assigned = useAssignedWork();
  const canView = usePermission("amc", "view") || assigned.counts.amc > 0;
  const canEdit = usePermission("amc", "edit");
  const isAdmin = user?.role === "admin";

  const [statusFilter, setStatusFilter] = useState("active");
  const [records, setRecords] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [viewed, setViewed] = useState(null);
  const [modal, setModal] = useState(null); // { mode: "create" } | { mode: "edit", amc } | { mode: "renew", amc }
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [autoSchedule, setAutoSchedule] = useState(null);
  const [isSavingSetting, setIsSavingSetting] = useState(false);

  const [reloadKey, setReloadKey] = useState(0);

  // State is only set in the request's callbacks, never in the effect body.
  useEffect(() => {
    if (!canView) return undefined;
    let cancelled = false;
    listAmc(statusFilter === "all" ? {} : { status: statusFilter })
      .then((response) => {
        if (cancelled) return;
        setRecords(response.data.data);
        setError(null);
        setIsLoading(false);
      })
      .catch((fetchError) => {
        if (cancelled) return;
        setError(fetchError);
        setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [canView, statusFilter, reloadKey]);

  const refetch = useCallback(() => {
    setIsLoading(true);
    setReloadKey((key) => key + 1);
  }, []);

  function handleStatusFilter(value) {
    setIsLoading(true);
    setStatusFilter(value);
  }

  useEffect(() => {
    if (!isAdmin) return undefined;
    let cancelled = false;
    getAmcSettings()
      .then((response) => !cancelled && setAutoSchedule(Boolean(response.data.data.autoScheduleCleaning)))
      .catch(() => !cancelled && setAutoSchedule(null));
    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  async function handleToggleAutoSchedule(checked) {
    setIsSavingSetting(true);
    try {
      const response = await saveAmcSettings({ autoScheduleCleaning: checked });
      setAutoSchedule(Boolean(response.data.data.autoScheduleCleaning));
      message.success(checked ? "AMC visits will be scheduled automatically" : "Automatic AMC visits turned off");
    } catch (saveError) {
      message.error(saveError.response?.data?.message || "Could not save the setting");
    } finally {
      setIsSavingSetting(false);
    }
  }

  async function handleSubmit(payload) {
    setIsSubmitting(true);
    try {
      if (modal.mode === "edit") {
        await updateAmc(modal.amc._id, payload);
        message.success("AMC saved");
      } else if (modal.mode === "renew") {
        await renewAmc(modal.amc._id, payload);
        message.success("AMC renewed — a new term has been created");
      } else {
        await createAmc(payload);
        message.success("AMC added");
      }
      setModal(null);
      refetch();
    } catch (submitError) {
      message.error(submitError.response?.data?.message || "Could not save the AMC — please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!canView) {
    if (assigned.isLoading) return null;
    return <Result status="403" title="No access" subTitle="You do not have permission to see AMC contracts." />;
  }

  const columns = [
    {
      title: "Customer",
      dataIndex: "customerName",
      key: "customer",
      render: (name, record) => <Link to={`/customers/${record.customerId}`}>{name || "Customer"}</Link>,
    },
    {
      title: "Start",
      dataIndex: "startDate",
      key: "startDate",
      render: (value) => dayjs(value).format("DD MMM YYYY"),
    },
    {
      title: "End",
      dataIndex: "renewalDate",
      key: "renewalDate",
      render: (value, record) => (
        <Space size={6} wrap>
          <span>{dayjs(value).format("DD MMM YYYY")}</span>
          {record.isExpiringSoon && (
            <StatusTag domain="amc" status="expiring">
              Ends soon
            </StatusTag>
          )}
          {record.status === "expired" && (
            <StatusTag domain="amc" status="expired">
              Ended
            </StatusTag>
          )}
        </Space>
      ),
    },
    {
      title: "Amount",
      dataIndex: "amount",
      key: "amount",
      align: "right",
      render: (value) => <span className="tabular-nums">{value == null ? "—" : money(value)}</span>,
    },
    {
      title: "Services (visits a year)",
      dataIndex: "servicesIncluded",
      key: "servicesIncluded",
      render: (services = []) => (
        <div className="min-w-[180px]">
          {services.map((item) => (
            <div key={item.type}>
              {item.label}
              <span className="text-ink-500">
                {item.visitsPerYear === 0 ? " (on call)" : item.visitsPerYear == null ? "" : ` (${item.visitsPerYear})`}
              </span>
            </div>
          ))}
        </div>
      ),
    },
    {
      title: "Staff",
      key: "staff",
      render: (_, record) => amcStaffNames(record).join(", ") || "—",
    },
    {
      title: "",
      key: "actions",
      align: "right",
      render: (_, record) => (
        <Space size={4}>
          <Button size="small" icon={<EyeOutlined />} onClick={() => setViewed(record)}>
            View
          </Button>
          {canEdit && (
            <Button size="small" icon={<EditOutlined />} onClick={() => setModal({ mode: "edit", amc: record })}>
              Edit
            </Button>
          )}
          {canEdit && record.status === "active" && (
            <Button size="small" icon={<ReloadOutlined />} onClick={() => setModal({ mode: "renew", amc: record })}>
              Renew
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="AMC"
        description="Annual maintenance contracts: dates, amount, the services included and who does them. The admin is reminded 30 days before each one ends."
        extra={
          canEdit && (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setModal({ mode: "create" })}>
              Add AMC
            </Button>
          )
        }
      />

      {isAdmin && (
        <SectionCard title="AMC visits" className="mb-4 !h-auto">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl text-sm text-ink-600">
              <Text strong className="!text-ink-900">
                Schedule AMC visits automatically
              </Text>
              <div>
                When on, the visits of each service in an AMC are spread evenly from its start date. A week before each one, a
                service is added for the staff who do it, and they get a notification.
              </div>
            </div>
            <Switch
              aria-label="Schedule AMC visits automatically"
              checked={Boolean(autoSchedule)}
              loading={isSavingSetting || autoSchedule === null}
              onChange={handleToggleAutoSchedule}
              checkedChildren="On"
              unCheckedChildren="Off"
            />
          </div>
        </SectionCard>
      )}

      <SectionCard
        title="Contracts"
        className="!h-auto"
        extra={<Segmented size="small" options={STATUS_FILTERS} value={statusFilter} onChange={handleStatusFilter} />}
        isLoading={isLoading}
        error={error ? "Could not load AMC contracts. Please try again." : null}
        onRetry={refetch}
        isEmpty={records.length === 0}
        emptyTitle={statusFilter === "active" ? "No active AMC contracts" : "No AMC contracts"}
      >
        <Table rowKey="_id" columns={columns} dataSource={records} pagination={false} size="middle" scroll={{ x: 1000 }} />
      </SectionCard>

      {viewed && <AmcDetailDrawer key={viewed._id} amc={viewed} onClose={() => setViewed(null)} />}
      <AmcFormModal
        open={modal?.mode === "create" || modal?.mode === "edit"}
        amc={modal?.mode === "edit" ? modal.amc : null}
        onCancel={() => setModal(null)}
        onSubmit={handleSubmit}
        isSubmitting={isSubmitting}
      />
      <AmcRenewModal
        open={modal?.mode === "renew"}
        amc={modal?.mode === "renew" ? modal.amc : null}
        onCancel={() => setModal(null)}
        onSubmit={handleSubmit}
        isSubmitting={isSubmitting}
      />
    </>
  );
}

export default AmcPage;
