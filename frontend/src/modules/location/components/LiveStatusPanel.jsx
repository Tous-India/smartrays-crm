import { useEffect, useMemo, useState } from "react";
import { Drawer, Skeleton, Timeline } from "antd";
import { fetchLocationTimeline } from "../api/locationApi";
import { EmptyState } from "../../../components/ui/SectionCard";
import { navy } from "../../../theme/tokens";
import { withLiveStatusColors } from "../liveStatusColor";
import { formatTime, toLocalDateKey } from "../../../utils/date.utils";

/**
 * Live employee status (2026-10-23) — the counts at the top (tap to filter),
 * the team list with problems first (the server's order), and one person's
 * day as a timeline. Names and colours come from GET /location/config
 * (`statuses`), the same list the app uses.
 */
const COUNTED = ["moving", "stationary", "at_site", "offline", "location_off", "disconnected"];

function minutesSince(iso) {
  return iso ? Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000)) : null;
}

function duration(minutes) {
  if (minutes === null) return "";
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")} min`;
}

/** The one line under a name: what that status means right now. */
function detailLine(person) {
  const parts = [];
  if (person.status === "moving" && person.speedKmh) parts.push(`about ${person.speedKmh} km/h`);
  if (person.status === "stationary") parts.push(`at the same place for ${duration(minutesSince(person.since))}`);
  if (person.place) parts.push(person.place);
  if (["offline", "disconnected"].includes(person.status)) parts.push(`last synced ${duration(minutesSince(person.lastSyncAt))} ago`);
  if (person.status === "location_off") parts.push(`since ${formatTime(person.since)}`);
  if (person.status === "checked_out" && person.since) parts.push(`at ${formatTime(person.since)}`);
  return parts.join(" · ");
}

function StatusDot({ color }) {
  return <span aria-hidden="true" className="inline-block h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: color }} />;
}

function PersonDay({ person, meta, onClose }) {
  const [entries, setEntries] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // The browser's own date — the office is in India (the date-format rule forbids toLocale*String).
    const today = toLocalDateKey(new Date());
    fetchLocationTimeline(person.employeeId, today)
      .then((response) => !cancelled && setEntries(response.data.data.entries))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [person.employeeId]);

  return (
    <Drawer open onClose={onClose} title={person.name} width={380}>
      <p className="flex items-center gap-2 text-base font-semibold">
        <StatusDot color={meta[person.status]?.color} />
        {meta[person.status]?.label ?? person.status}
        {person.since && <span className="font-normal text-ink-500">since {formatTime(person.since)}</span>}
      </p>
      <p className="mt-1 text-ink-600">{detailLine(person)}</p>
      {typeof person.battery === "number" && (
        <p className={person.batteryLow ? "mt-1 font-semibold text-warning-fg" : "mt-1 text-ink-600"}>
          Battery {person.battery} %{person.charging ? " (charging)" : ""}
        </p>
      )}
      {person.lastPingAt && <p className="mt-1 text-ink-600">Last update {formatTime(person.lastPingAt)}</p>}

      <h3 className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wider text-ink-500">Today</h3>
      {failed ? (
        <p className="text-danger-fg">Could not load the day.</p>
      ) : entries === null ? (
        <Skeleton active title={false} paragraph={{ rows: 3 }} />
      ) : entries.length === 0 ? (
        <EmptyState compact title="Nothing recorded today." />
      ) : (
        <Timeline
          items={entries.map((entry, index) => ({
            key: `${entry.at}-${index}`,
            color: meta[entry.status]?.color ?? navy[700],
            children: (
              <div>
                <p className="mb-0 font-medium text-ink-900">{entry.label}</p>
                <p className="mb-0 text-xs text-ink-500">{formatTime(entry.at)}</p>
              </div>
            ),
          }))}
        />
      )}
    </Drawer>
  );
}

function LiveStatusPanel({ live, statuses, onSelect }) {
  const [filter, setFilter] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  // Colours from theme/status.js "live" (UI redesign 2026-12); the server's
  // colour is kept only for a status the mapping does not know.
  const meta = useMemo(() => Object.fromEntries(withLiveStatusColors(statuses).map((s) => [s.key, s])), [statuses]);
  const people = live?.people ?? [];
  const shown = filter ? people.filter((person) => person.status === filter) : people;
  const selected = people.find((person) => person.employeeId === selectedId) ?? null;

  function open(person) {
    setSelectedId(person.employeeId);
    onSelect?.(person.employeeId);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {COUNTED.map((key) => {
          const active = filter === key;
          return (
            <button
              key={key}
              type="button"
              data-color={meta[key]?.color}
              aria-pressed={active}
              onClick={() => setFilter(active ? null : key)}
              className={`flex min-h-10 items-center gap-2 rounded-full border px-3 text-sm transition-colors ${active ? "border-navy-700 bg-navy-50" : "border-ink-200 bg-white hover:bg-ink-50"}`}
            >
              <StatusDot color={meta[key]?.color} />
              <span className="font-medium text-ink-800 tabular-nums">
                {meta[key]?.label ?? key} {live?.counts?.[key] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {shown.length === 0 ? (
        <EmptyState compact title={filter ? "Nobody in this state right now." : "No one on the team yet."} />
      ) : (
        <ul className="m-0 list-none divide-y divide-ink-200 overflow-hidden rounded-xl border border-ink-200 bg-white p-0">
          {shown.map((person) => (
            <li key={person.employeeId}>
              <button
                type="button"
                data-testid={`live-row-${person.employeeId}`}
                onClick={() => open(person)}
                className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-ink-50"
              >
                <StatusDot color={meta[person.status]?.color} />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2">
                    <span className="font-medium text-ink-900">{person.name}</span>
                    <span className="text-sm text-ink-700">{meta[person.status]?.label ?? person.status}</span>
                    {person.batteryLow && (
                      <span className="rounded bg-warning-bg px-1.5 text-xs font-semibold text-warning-fg">Battery low · {person.battery} %</span>
                    )}
                  </span>
                  <span className="block text-sm text-ink-500">{detailLine(person)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {selected && <PersonDay person={selected} meta={meta} onClose={() => setSelectedId(null)} />}
    </div>
  );
}

export default LiveStatusPanel;
