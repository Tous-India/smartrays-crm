import { Alert, Empty, Skeleton } from "antd";
import PageHeader from "../components/ui/PageHeader";
import { WhoIsOffRow } from "../modules/leave/components/WhoIsOffList";
import { dayDate, rangeLabel, useWhoIsOff } from "../modules/leave/whoIsOff.utils";

/**
 * Who's on leave, next 30 days (client request, 21 Dec 2026) — for everyone.
 * Grouped by the day the leave starts (ongoing leave under "Today").
 */
export default function WhoIsOffPage() {
  const { isLoading, error, today, later, todayKey } = useWhoIsOff(30);
  const groups = [];
  if (today.length) groups.push({ key: "today", title: "Today", people: today });
  for (const p of later) {
    let g = groups.find((x) => x.key === p.from);
    if (!g) groups.push((g = { key: p.from, title: dayDate(p.from), people: [] }));
    g.people.push(p);
  }

  return (
    <div data-testid="who-is-off-page">
      <PageHeader title="Who's on leave" description={`Approved leave for the next 30 days, from ${dayDate(todayKey)}.`} />
      {isLoading ? (
        <Skeleton active />
      ) : error ? (
        <Alert type="error" showIcon message="Couldn't load who is on leave" />
      ) : groups.length === 0 ? (
        <Empty description="Nobody is on leave in the next 30 days" data-testid="who-is-off-empty" />
      ) : (
        <div className="flex max-w-2xl flex-col gap-4">
          {groups.map((g) => (
            <section key={g.key} data-testid="who-is-off-group">
              <h2 className="m-0 text-[11px] font-semibold uppercase tracking-wider text-ink-500">{g.title}</h2>
              <ul className="m-0 list-none divide-y divide-ink-100 p-0">
                {g.people.map((p) => (
                  <WhoIsOffRow key={`${p.userId}-${p.from}`} person={p} label={rangeLabel(p)} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
