import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button, DatePicker, Result, Tag } from "antd";
import FilterBar from "../../../components/ui/FilterBar";
import PageHeader from "../../../components/ui/PageHeader";
import { EmptyState, ErrorState } from "../../../components/ui/SectionCard";
import { statusTagColor } from "../../../theme/status";
import { LeftOutlined, PlusOutlined, RightOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { usePermission } from "../../../hooks/usePermission";
import { useAssignedWork } from "../../../hooks/useAssignedWork";
import { listVisits } from "../api/visitApi";
import { VISIT_STATUS, explainVisit, isLeadVisit, visitTargetName } from "../constants/visit.constants";
import VisitDetailDrawer from "./VisitDetailDrawer";
import AssignVisitModal from "./AssignVisitModal";

/**
 * `/visits` (2026-10-22) — verified site visits, one day at a time. Each
 * visit shows the system's verdict (Verified / Left early / Not at site /
 * At site now / Not started) with one plain sentence saying why; a tap opens
 * it next to that day's real route. Problems first, so the owner sees them
 * without reading the whole list. Scope is the server's: admin all, manager
 * their team, an employee their own.
 */
const ORDER = ["not_at_site", "left_early", "at_site", "not_started", "verified"];

function VisitsPage() {
  // Whoever is sent on a visit can open it, without services.view (18 Dec 2026).
  const assigned = useAssignedWork();
  const canView = usePermission("services", "view") || assigned.counts.visits > 0;
  const canAssign = usePermission("services", "create");
  const navigate = useNavigate();
  const { id: openId } = useParams();
  const [date, setDate] = useState(dayjs());
  const [visits, setVisits] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isAssigning, setIsAssigning] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await listVisits(date.format("YYYY-MM-DD"));
      setVisits(response.data.data);
    } catch (loadError) {
      setError(loadError);
    } finally {
      setIsLoading(false);
    }
  }, [date]);

  useEffect(() => {
    if (canView) load();
  }, [load, canView]);

  const sorted = useMemo(() => [...visits].sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status)), [visits]);
  const problems = visits.filter((visit) => visit.status === "not_at_site" || visit.status === "left_early").length;

  if (!canView) {
    if (assigned.isLoading) return null;
    return <Result status="403" title="No access" subTitle="You do not have access to site visits." />;
  }

  return (
    <div className="space-y-4">
      <PageHeader
        className="!mb-2"
        title="Site visits"
        description="Checked by the phone's location — not by what anyone reports."
        extra={
          canAssign ? (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setIsAssigning(true)}>
              Assign a visit
            </Button>
          ) : null
        }
      />

      <FilterBar boxed>
        <Button icon={<LeftOutlined />} onClick={() => setDate((d) => d.subtract(1, "day"))} aria-label="Previous day" />
        <DatePicker value={date} onChange={(value) => value && setDate(value)} allowClear={false} format="ddd, DD MMM YYYY" />
        <Button icon={<RightOutlined />} onClick={() => setDate((d) => d.add(1, "day"))} aria-label="Next day" />
        {!date.isSame(dayjs(), "day") && <Button onClick={() => setDate(dayjs())}>Today</Button>}
        {problems > 0 && <Tag color={statusTagColor("visit", "not_at_site")} className="ml-1">{problems} need a look</Tag>}
      </FilterBar>

      {error && <ErrorState message="Could not load visits" onRetry={load} />}

      {isLoading ? (
        <div className="space-y-2" aria-busy="true">
          {[0, 1, 2].map((i) => (
            // Plain blocks, not Ant Skeleton: its paragraph is a <ul>/<li>,
            // which would read as visits to a screen reader.
            <div key={i} className="space-y-2 rounded-xl border border-ink-200 p-4">
              <div className="h-4 w-2/5 animate-pulse rounded bg-ink-100" />
              <div className="h-3 w-3/4 animate-pulse rounded bg-ink-100" />
            </div>
          ))}
        </div>
      ) : error ? null : sorted.length === 0 ? (
        <EmptyState title="No visits on this day." />
      ) : (
        <ul className="m-0 list-none space-y-2 p-0">
          {sorted.map((visit) => (
            <li key={visit._id}>
              <button
                type="button"
                onClick={() => navigate(`/visits/${visit._id}`)}
                className="flex w-full items-start justify-between gap-3 rounded-xl border border-ink-200 bg-white p-4 text-left shadow-card transition-shadow hover:border-navy-300 hover:shadow-raised"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-ink-900">
                    {visit.assignee.name} · {visitTargetName(visit)}
                    {isLeadVisit(visit) && <Tag className="ml-2 align-middle">New lead</Tag>}
                  </div>
                  <div className="text-ink-600">{visit.purpose}{visit.siteAddress ? ` · ${visit.siteAddress}` : ""}</div>
                  <div className="text-sm text-ink-500">{explainVisit(visit)}</div>
                </div>
                <Tag color={VISIT_STATUS[visit.status]?.color} className="shrink-0">
                  {VISIT_STATUS[visit.status]?.label}
                </Tag>
              </button>
            </li>
          ))}
        </ul>
      )}

      {openId && <VisitDetailDrawer visitId={openId} onClose={() => navigate("/visits")} />}
      {isAssigning && (
        <AssignVisitModal
          defaultDate={date}
          onClose={() => setIsAssigning(false)}
          onAssigned={() => {
            setIsAssigning(false);
            load();
          }}
        />
      )}
    </div>
  );
}

export default VisitsPage;
