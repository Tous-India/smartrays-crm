import { useEffect, useState } from "react";
import dayjs from "dayjs";
import { Descriptions, Drawer, Grid } from "antd";
import { EmptyState, ErrorState } from "../../../components/ui/SectionCard";
import { StatusTag } from "../../../components/ui/StatusTag";
import { money } from "../../../utils/currency.utils";
import { getAmcVisits } from "../api/amcApi";
import { AMC_VISIT_STATUS_LABELS, amcStaffNames, visitsText } from "../constants/amcServices.constants";

const day = (value) => dayjs(value).format("DD MMM YYYY");

/**
 * One AMC (owner, 15 Dec 2026): its dates and amount, then each service it
 * includes with that service's past and coming visits. "Planned" dates are
 * worked out from the visits per year; a week before each one the daily run
 * turns it into a service, but only while automatic visits are on.
 *
 * Mount it with `key={amc._id}` while an AMC is open; it loads once.
 */
function AmcDetailDrawer({ amc, customerName, onClose }) {
  const isPhone = !Grid.useBreakpoint().sm;
  const [history, setHistory] = useState(null);
  const [hasFailed, setHasFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getAmcVisits(amc._id)
      .then((response) => {
        if (cancelled) return;
        setHistory(response.data.data);
        setHasFailed(false);
      })
      .catch(() => !cancelled && setHasFailed(true));
    return () => {
      cancelled = true;
    };
  }, [amc._id, reloadKey]);

  const hasPlanned = history?.services.some((group) => group.visits.some((visit) => visit.status === "planned"));

  return (
    <Drawer
      open
      onClose={onClose}
      width={isPhone ? "100%" : 560}
      title={`AMC — ${amc.customerName || customerName || "Customer"}`}
      loading={!history && !hasFailed}
    >
      <Descriptions
        size="small"
        column={1}
        bordered
        items={[
          { key: "term", label: "Dates", children: `${day(amc.startDate)} to ${day(amc.renewalDate)}` },
          { key: "amount", label: "Amount", children: amc.amount == null ? "—" : money(amc.amount) },
          { key: "staff", label: "Staff", children: amcStaffNames(amc).join(", ") || "—" },
        ]}
      />

      <h3 className="!mb-0 !mt-6 text-base font-semibold text-ink-900">Services and visits</h3>
      {hasFailed && <ErrorState message="Could not load the visits. Please try again." onRetry={() => setReloadKey((key) => key + 1)} />}
      {hasPlanned && !history.autoSchedule && (
        <p className="!mb-0 !mt-1 text-sm text-ink-600">
          Automatic visits are off, so planned visits are not given to staff until an admin turns them on.
        </p>
      )}
      {history?.services.map((group) => (
        <ServiceVisits key={group.type} group={group} />
      ))}
    </Drawer>
  );
}

function ServiceVisits({ group }) {
  const startOfToday = dayjs().startOf("day");
  const isPast = (visit) => visit.status === "completed" || dayjs(visit.date).isBefore(startOfToday);
  const parts = [
    { title: "Past", visits: group.visits.filter(isPast) },
    { title: "Upcoming", visits: group.visits.filter((visit) => !isPast(visit)) },
  ].filter((part) => part.visits.length > 0);

  return (
    <section aria-label={group.label} className="mt-4 rounded-lg border border-solid border-ink-200 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="m-0 text-sm font-semibold text-ink-900">{group.label}</h4>
        <span className="text-sm text-ink-600">{group.included ? visitsText(group.visitsPerYear) : "No longer included"}</span>
      </div>
      {parts.length === 0 && <EmptyState compact title="No visits yet" />}
      {parts.map((part) => (
        <div key={part.title} className="mt-3">
          <div className="text-xs font-medium text-ink-500">{part.title}</div>
          <ul className="!m-0 list-none divide-y divide-ink-200 p-0">
            {part.visits.map((visit) => (
              <li key={visit.serviceId || visit.date} className="flex items-center gap-3 py-2 text-sm">
                <span className="w-[92px] shrink-0 tabular-nums text-ink-900">{day(visit.date)}</span>
                <span className="min-w-0 flex-1 text-ink-600">
                  {visit.staff.map((person) => person.name).filter(Boolean).join(", ") || "No staff chosen"}
                </span>
                <StatusTag domain="amcVisit" status={visit.status} className="!mr-0">
                  {AMC_VISIT_STATUS_LABELS[visit.status]}
                </StatusTag>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

export default AmcDetailDrawer;
