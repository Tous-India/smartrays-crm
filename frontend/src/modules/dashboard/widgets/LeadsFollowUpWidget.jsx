import { Link } from "react-router-dom";
import { Tag } from "antd";
import { leadCard } from "../../../theme/tokens";
import { PhoneOutlined, RightOutlined } from "@ant-design/icons";
import { usePermission } from "../../../hooks/usePermission";
import { getLeadCount, listLeads } from "../../lead/api/leadApi";
import { StatusTag } from "../../../components/ui/StatusTag";
import { formatDate } from "../../../utils/date.utils";
import { ROUTE_PATHS } from "../../../constants/routePaths.constants";
import { useWidgetData } from "../utils/useWidgetData";
import WidgetCard from "./WidgetCard";

const SHOWN = 5;

/**
 * Today + overdue follow-up counts, plus a short linked list. Reuses the
 * Leads list page's own `followUp` filter values ("today"/"overdue") via two
 * parallel calls — same server-side scoping as every other Leads widget,
 * just two filtered fetches instead of one unfiltered one.
 */
function LeadsFollowUpWidget() {
  const canView = usePermission("leads", "view");
  const { data, isLoading, error, reload } = useWidgetData(canView, async () => {
    // Hot = open leads flagged hot (audit 15 Dec 2026: hot leads on the
    // dashboard, without bringing back the separate card the owner removed).
    const [todayResponse, overdueResponse, hotResponse] = await Promise.all([
      listLeads({ followUp: "today" }),
      listLeads({ followUp: "overdue" }),
      getLeadCount({ hot: "true" }),
    ]);
    return {
      today: todayResponse.data.data || [],
      overdue: overdueResponse.data.data || [],
      hot: hotResponse?.data?.data?.count || 0,
    };
  });

  if (!canView) {
    return null;
  }

  const todayLeads = data?.today || [];
  const overdueLeads = data?.overdue || [];
  const hotCount = data?.hot || 0;
  // Overdue first — more urgent than today's, matching the Leads list page's
  // own "overdue follow-ups render red" precedent.
  const combined = [
    ...overdueLeads.map((lead) => ({ ...lead, _bucket: "overdue" })),
    ...todayLeads.map((lead) => ({ ...lead, _bucket: "today" })),
  ].slice(0, SHOWN);

  const chips = [
    // Overdue rose and Hot peach: the Leads page cards' pastels (owner, 15 Dec 2026).
    { key: "overdue", label: "Overdue", value: overdueLeads.length, pastel: overdueLeads.length > 0 ? leadCard.overdue : null },
    { key: "today", label: "Today", value: todayLeads.length, className: todayLeads.length > 0 ? "bg-warning-bg text-warning-fg" : "bg-ink-50 text-ink-900" },
    { key: "hot", label: "Hot", value: hotCount, pastel: hotCount > 0 ? leadCard.hot : null },
  ];

  return (
    <WidgetCard
      title="Follow-ups due"
      subtitle="Calls to make"
      icon={<PhoneOutlined />}
      isLoading={isLoading}
      error={error}
      onRetry={reload}
      isEmpty={!isLoading && !error && combined.length === 0 && hotCount === 0}
      emptyDescription="No follow-ups due"
      extra={
        <Link to={ROUTE_PATHS.LEADS} className="inline-flex items-center gap-1 text-sm font-medium">
          Leads <RightOutlined className="text-[10px]" />
        </Link>
      }
    >
      <div className="grid grid-cols-3 gap-2">
        {chips.map((chip) => (
          <div
            key={chip.key}
            className={`rounded-lg px-3 py-2 ${chip.pastel ? "" : chip.className || "bg-ink-50 text-ink-900"}`}
            style={chip.pastel ? { backgroundColor: chip.pastel.bg, color: chip.pastel.chipFg } : undefined}
          >
            <span className="sr-only">{`${chip.label}: ${chip.value}`}</span>
            <div aria-hidden="true" className="text-xl font-semibold leading-7 tabular-nums">
              {chip.value}
            </div>
            <div aria-hidden="true" className="text-xs font-medium opacity-90">
              {chip.label}
            </div>
          </div>
        ))}
      </div>
      <ul className="m-0 mt-3 list-none divide-y divide-ink-100 p-0">
        {combined.map((lead) => (
          <li key={`${lead._bucket}-${lead._id}`} className="flex items-center justify-between gap-3 py-2">
            <div className="min-w-0">
              <Link to={`/leads/${lead._id}`} className="block truncate font-medium">
                {lead.name}
              </Link>
              {(lead.companyName || lead.followUpDate) && (
                <div className="truncate text-xs text-ink-500">
                  {[lead.companyName, lead.followUpDate && formatDate(lead.followUpDate)].filter(Boolean).join(" · ")}
                </div>
              )}
            </div>
            {lead._bucket === "overdue" ? (
              <Tag
                bordered={false}
                className="!mr-0 shrink-0"
                style={{ backgroundColor: leadCard.overdue.chipBg, color: leadCard.overdue.chipFg }}
              >
                Overdue
              </Tag>
            ) : (
              <StatusTag domain="followUp" status={lead._bucket} className="!mr-0 shrink-0">
                Today
              </StatusTag>
            )}
          </li>
        ))}
      </ul>
    </WidgetCard>
  );
}

export default LeadsFollowUpWidget;
