import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { App, Button, Popconfirm, Result, Table } from "antd";
import { ArrowLeftOutlined, UndoOutlined } from "@ant-design/icons";
import PageHeader from "../../../components/ui/PageHeader";
import { EmptyState } from "../../../components/ui/SectionCard";
import useSessionStore from "../../../store/sessionStore";
import { listDeletedLeads, restoreLead } from "../api/leadApi";
import { formatDateTime } from "../../../utils/date.utils";
import { ROUTE_PATHS } from "../../../constants/routePaths.constants";

/**
 * `/leads/deleted` (14 Dec 2026, after every lead was bulk-deleted on 10
 * Dec). The admin ROLE only — `GET /leads/deleted` and
 * `POST /leads/:id/restore` are `requireAdmin` on the server, so nobody
 * else is sent here or fetches anything. Each row can be restored, which
 * puts the lead back in every list, report and count.
 */
function DeletedLeadsList() {
  const { message } = App.useApp();
  const [leads, setLeads] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [restoringId, setRestoringId] = useState(null);

  // State is only set once the request settles (never synchronously inside
  // the effect below), so loading starts true and simply turns off.
  const load = useCallback(
    () =>
      listDeletedLeads()
        .then((response) => setLeads(response.data.data || []))
        .catch((error) => message.error(error.response?.data?.message || "Failed to load deleted leads"))
        .finally(() => setIsLoading(false)),
    [message]
  );

  useEffect(() => {
    load();
  }, [load]);

  async function handleRestore(lead) {
    setRestoringId(lead._id);
    try {
      await restoreLead(lead._id);
      message.success(`${lead.name} restored`);
      await load();
    } catch (error) {
      message.error(error.response?.data?.message || "Failed to restore lead");
    } finally {
      setRestoringId(null);
    }
  }

  const columns = [
    { title: "Name", dataIndex: "name", render: (name) => <span className="font-medium text-ink-900">{name}</span> },
    { title: "Company", dataIndex: "companyName", render: (value) => value || "—" },
    { title: "Deleted", dataIndex: "deletedAt", render: (value) => (value ? formatDateTime(value) : "—") },
    { title: "Deleted by", dataIndex: "deletedBy", render: (deletedBy) => deletedBy?.name || "—" },
    {
      title: "",
      key: "actions",
      align: "right",
      render: (_, lead) => (
        <Popconfirm
          title={`Restore ${lead.name}?`}
          description="It goes back into the Leads list, reports and counts."
          okText="Restore"
          onConfirm={() => handleRestore(lead)}
        >
          <Button size="small" icon={<UndoOutlined />} loading={restoringId === lead._id}>
            Restore
          </Button>
        </Popconfirm>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Deleted leads"
        description="Leads that were deleted. Only the admin sees this page."
        extra={
          <Link
            to={ROUTE_PATHS.LEADS}
            className="inline-flex items-center gap-1 px-2 text-sm font-medium text-ink-700 hover:text-ink-900"
          >
            <ArrowLeftOutlined /> Back to Leads
          </Link>
        }
      />
      <Table
        rowKey="_id"
        className="app-data-table"
        loading={isLoading}
        dataSource={leads}
        columns={columns}
        pagination={{ pageSize: 20 }}
        scroll={{ x: "max-content" }}
        locale={{ emptyText: <EmptyState title="No deleted leads" description="Nothing has been deleted." /> }}
      />
    </div>
  );
}

function DeletedLeadsPage() {
  const role = useSessionStore((state) => state.user?.role);

  if (role !== "admin") {
    return <Result status="403" title="Not authorized" subTitle="Only the admin can see deleted leads." />;
  }

  return <DeletedLeadsList />;
}

export default DeletedLeadsPage;
