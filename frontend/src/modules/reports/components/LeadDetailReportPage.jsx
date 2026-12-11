import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { DatePicker, Result, Select, Table, Timeline } from "antd";
import { ArrowLeftOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import PageHeader from "../../../components/ui/PageHeader";
import SectionCard from "../../../components/ui/SectionCard";
import { StatusTag } from "../../../components/ui/StatusTag";
import ReportDownloadButton from "../../../components/ReportDownloadButton";
import { usePermission } from "../../../hooks/usePermission";
import { useUserDirectory } from "../../../hooks/useUserDirectory";
import { ROUTE_PATHS } from "../../../constants/routePaths.constants";
import { formatDate, formatDateTime } from "../../../utils/date.utils";
import { LEAD_STATUSES, LEAD_STATUS_LABELS } from "../../lead/constants/lead.constants";
import { getLeadSources } from "../../lead/api/leadApi";
import { getLeadDetailReport } from "../api/leadDetailReportApi";
import { buildLeadReportFilters } from "../utils/leadReportFilters";

const { RangePicker } = DatePicker;
const STATUS_OPTIONS = LEAD_STATUSES.map((value) => ({ value, label: LEAD_STATUS_LABELS[value] }));

function LeadTimeline({ lead }) {
  return (
    <Timeline
      className="!mt-2"
      items={lead.timeline.map((entry, index) => ({
        key: `${entry.type}-${index}`,
        children: (
          <div>
            <div className="font-medium text-ink-900">
              {entry.title} <span className="font-normal text-ink-500">· {entry.at ? formatDateTime(entry.at) : "—"}</span>
            </div>
            {entry.detail && <div className="whitespace-pre-wrap text-ink-600">{entry.detail}</div>}
          </div>
        ),
      }))}
    />
  );
}

/**
 * `/reports/leads` — the lead detailed report (11 Dec 2026, owner's brief).
 * Read only. Counts by status and by salesperson, then every lead with its
 * whole timeline (added, calls, visits, surveys, notes, follow-up, Not
 * eligible reason), filtered by date added, source, status and salesperson.
 * Excel and PDF carry the same data. Same access as the other lead reports
 * (leads.view); the server keeps each person to the leads they can see.
 */
function LeadDetailReportPage() {
  const canView = usePermission("leads", "view");
  const { users } = useUserDirectory();
  const [range, setRange] = useState(null);
  const [source, setSource] = useState(undefined);
  const [status, setStatus] = useState(undefined);
  const [owner, setOwner] = useState(undefined);
  const [sources, setSources] = useState([]);
  const [reloads, setReloads] = useState(0);
  // The last answer and which request it answered; loading = "not this one yet".
  const [result, setResult] = useState({ key: null, report: null, error: null });

  const filters = useMemo(() => buildLeadReportFilters({ range, source, status, owner }), [range, source, status, owner]);
  const requestKey = `${JSON.stringify(filters)}#${reloads}`;
  const isLoading = result.key !== requestKey;
  const report = result.report;
  const error = isLoading ? null : result.error;
  const load = useCallback(() => setReloads((count) => count + 1), []);

  useEffect(() => {
    if (!canView) return undefined;
    let cancelled = false;
    getLeadDetailReport(filters)
      .then((response) => {
        if (!cancelled) setResult({ key: requestKey, report: response.data.data, error: null });
      })
      .catch((loadError) => {
        if (!cancelled) setResult((previous) => ({ key: requestKey, report: previous.report, error: loadError }));
      });
    return () => {
      cancelled = true;
    };
  }, [canView, filters, requestKey]);

  useEffect(() => {
    if (!canView) return;
    getLeadSources()
      .then((response) => setSources(response.data.data || []))
      .catch(() => setSources([]));
  }, [canView]);

  if (!canView) {
    return <Result status="403" title="No access" subTitle="You do not have access to lead reports." />;
  }

  const ownerColumns = [
    { title: "Salesperson", dataIndex: "name", key: "name", fixed: "left" },
    { title: "Total", dataIndex: "total", key: "total" },
    ...LEAD_STATUSES.map((value) => ({
      title: LEAD_STATUS_LABELS[value],
      key: value,
      render: (_, row) => row.counts[value] || 0,
    })),
  ];

  const leadColumns = [
    {
      title: "Lead",
      key: "name",
      render: (_, lead) => (
        <div>
          <div className="font-medium text-ink-900">{lead.name}</div>
          {lead.companyName && <div className="text-xs text-ink-500">{lead.companyName}</div>}
        </div>
      ),
    },
    {
      title: "Status",
      key: "status",
      render: (_, lead) => (
        <StatusTag domain="lead" status={lead.status}>
          {LEAD_STATUS_LABELS[lead.status] || lead.statusLabel}
        </StatusTag>
      ),
    },
    { title: "Salesperson", key: "owner", render: (_, lead) => lead.owner?.name || "—" },
    { title: "Source", dataIndex: "source", key: "source", render: (value) => value || "—" },
    { title: "Added", key: "createdAt", render: (_, lead) => formatDate(lead.createdAt) },
    { title: "Calls", dataIndex: "callCount", key: "callCount" },
    { title: "Visits", dataIndex: "visitCount", key: "visitCount" },
    { title: "Surveys", dataIndex: "surveyCount", key: "surveyCount" },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Link to={ROUTE_PATHS.REPORTS} className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium !text-ink-600 hover:!text-navy-700">
          <ArrowLeftOutlined /> Back to Reports
        </Link>
        <PageHeader
          className="!mb-2"
          title="Lead detailed report"
          description="Every lead with its calls, visits, surveys and notes — counted by status and by salesperson."
        />
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-ink-200 bg-ink-50 p-3">
        <RangePicker
          value={range}
          onChange={setRange}
          aria-label="Date added"
          placeholder={["Added from", "Added to"]}
          disabledDate={(date) => date && date > dayjs().endOf("day")}
        />
        <Select
          value={source}
          onChange={setSource}
          allowClear
          placeholder="Any source"
          aria-label="Source"
          style={{ width: 170 }}
          options={sources.map((item) => ({ value: item.name, label: item.name }))}
        />
        <Select value={status} onChange={setStatus} allowClear placeholder="Any status" aria-label="Status" style={{ width: 170 }} options={STATUS_OPTIONS} />
        <Select
          value={owner}
          onChange={setOwner}
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder="Any salesperson"
          aria-label="Salesperson"
          style={{ width: 190 }}
          options={users.map((user) => ({ value: user._id, label: user.name }))}
        />
        <div className="ml-auto">
          <ReportDownloadButton module="leadDetail" filters={filters} filenamePrefix="lead-detailed" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <SectionCard title="By status" isLoading={isLoading} error={error ? "Could not load the report" : null} onRetry={load} className="!h-auto">
          {report && (
            <ul className="m-0 list-none space-y-1 p-0" aria-label="Leads by status">
              {report.byStatus.map((row) => (
                <li key={row.status} className="flex items-center justify-between gap-2">
                  <StatusTag domain="lead" status={row.status}>
                    {LEAD_STATUS_LABELS[row.status] || row.label}
                  </StatusTag>
                  <span className="font-semibold tabular-nums text-ink-900">{row.count}</span>
                </li>
              ))}
              <li className="flex items-center justify-between gap-2 border-t border-ink-200 pt-1 font-semibold">
                <span>Total</span>
                <span className="tabular-nums">{report.total}</span>
              </li>
            </ul>
          )}
        </SectionCard>
        <SectionCard
          title="By salesperson"
          className="!h-auto lg:col-span-2"
          isLoading={isLoading}
          error={error ? "Could not load the report" : null}
          onRetry={load}
          isEmpty={report?.byOwner.length === 0}
          emptyTitle="No leads match these filters"
        >
          {report && <Table size="small" rowKey={(row) => String(row.ownerId)} columns={ownerColumns} dataSource={report.byOwner} pagination={false} scroll={{ x: "max-content" }} />}
        </SectionCard>
      </div>

      <SectionCard
        title="Leads and their timeline"
        subtitle={report?.truncated ? `Showing the newest ${report.leads.length} of ${report.total}. Narrow the filters to see the rest.` : "Open a lead to see everything that happened."}
        className="!h-auto"
        isLoading={isLoading}
        error={error ? "Could not load the report" : null}
        onRetry={load}
        isEmpty={report?.leads.length === 0}
        emptyTitle="No leads match these filters"
      >
        {report && (
          <Table
            size="small"
            rowKey="_id"
            columns={leadColumns}
            dataSource={report.leads}
            expandable={{ expandedRowRender: (lead) => <LeadTimeline lead={lead} /> }}
            pagination={{ pageSize: 25, hideOnSinglePage: true, showSizeChanger: false }}
            scroll={{ x: "max-content" }}
          />
        )}
      </SectionCard>
    </div>
  );
}

export default LeadDetailReportPage;
