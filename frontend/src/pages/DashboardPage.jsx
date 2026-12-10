import { useLayoutEffect, useRef, useState } from "react";
import dayjs from "dayjs";
import useSessionStore from "../store/sessionStore";
import PageHeader from "../components/ui/PageHeader";
import InstallAppBanner from "../modules/appDownload/InstallAppBanner";
import { EmptyState } from "../components/ui/SectionCard";
import { getDashboardWidgetsForRole } from "../modules/dashboard/dashboardConfig";
import { todayLine } from "../modules/dashboard/utils/dashboardPeriods";

const NO_WIDGETS_MESSAGE = "No dashboard widgets are available for your role yet.";

// Where each `size` sits in the main grid (1 column on phones, 2 from md, 3 from xl).
const SPAN = {
  wide: "md:col-span-2",
  side: "",
  full: "md:col-span-2 xl:col-span-3",
};

// The KPI row's columns at xl, by how many tiles actually painted: one or two
// tiles keep a quarter each rather than stretching across the page.
// Wide-screen columns by tile count, so the row is always full (no empty gap).
const KPI_WIDE_COLUMNS = {
  1: "lg:grid-cols-1",
  2: "lg:grid-cols-2",
  3: "lg:grid-cols-3",
  4: "lg:grid-cols-2 xl:grid-cols-4",
};

const LEADS_BY_ROLE = {
  admin: "Here is your business today.",
  manager: "Here is your team today.",
};

function greeting(now) {
  const hour = now.hour();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/**
 * `/dashboard` — one shared shell per §7.13, composing widgets by role +
 * permission rather than branching into separate per-role dashboard pages
 * (mirrors `MainLayout`'s own nav-by-permission precedent). The role →
 * widget list itself lives in `dashboardConfig.js`; this page looks up the
 * current user's candidate list and lays it out (UI redesign 2026-12): a
 * greeting header, a row of KPI tiles, then a dense responsive grid where
 * each widget takes the span its config entry declares. Every widget
 * independently re-verifies its own permission before rendering anything and
 * fetches/handles its own loading/error/empty state, so one widget's API
 * failing can never blank the rest of the page.
 *
 * TWO WAYS TO END UP WITH NOTHING, ONE MESSAGE (§7.72). The candidate list
 * can be empty for a role — or it can be non-empty and every candidate can
 * self-gate to `null`. The page measures what its slots actually painted.
 * Widgets keep self-gating and keep returning `null`; the page just notices.
 *
 * Measured from the DOM on purpose, not from the catalog: the catalog cannot
 * know a widget's decision without duplicating every widget's permission
 * logic, and that duplication is exactly what self-gating exists to avoid.
 * A `useLayoutEffect` runs before paint, so the message appears in the same
 * frame as the (empty) grid — no flash of blank page first.
 */
function DashboardPage() {
  const user = useSessionStore((state) => state.user);
  const entries = getDashboardWidgetsForRole(user?.role);
  const kpis = entries.filter((entry) => entry.size === "kpi");
  const panels = entries.filter((entry) => entry.size !== "kpi");
  const rootRef = useRef(null);
  // null until measured, so the message is never shown on a frame the grid
  // has not been inspected yet.
  const [paintedCount, setPaintedCount] = useState(null);
  const [kpiTiles, setKpiTiles] = useState(0);

  useLayoutEffect(() => {
    if (!rootRef.current) {
      setPaintedCount(0);
      return;
    }

    // A widget that rendered null leaves its slot with no children at all;
    // one that rendered anything (a card, a skeleton, an error) fills it.
    const slots = rootRef.current.querySelectorAll("[data-dashboard-slot]");
    setPaintedCount([...slots].filter((slot) => slot.childElementCount > 0).length);
    setKpiTiles(rootRef.current.querySelectorAll('[data-dashboard-slot="kpi"] > *').length);
  });

  const nothingToShow = entries.length === 0 || paintedCount === 0;
  const now = dayjs();
  const firstName = (user?.name || "").trim().split(/\s+/)[0];

  return (
    <div className="min-w-0">
      <PageHeader
        eyebrow={todayLine(now)}
        title="Dashboard"
        description={`${greeting(now)}${firstName ? `, ${firstName}` : ""}. ${LEADS_BY_ROLE[user?.role] || "Here is your day."}`}
      />

      {/* Phone browsers only, employees (2026-12-10): point them at the app. */}
      {user?.role === "employee" && <InstallAppBanner />}

      {nothingToShow && (
        <div className="rounded-xl border border-ink-200 bg-white shadow-card">
          <EmptyState title={NO_WIDGETS_MESSAGE} />
        </div>
      )}

      {entries.length > 0 && (
        // Always rendered when there are candidates, even if they all paint
        // nothing: it is what gets measured.
        <div ref={rootRef} data-testid="dashboard-grid" className="flex min-w-0 flex-col gap-3 sm:gap-4">
          {kpis.length > 0 && (
            <div
              data-testid="dashboard-kpis"
              className={`grid grid-cols-1 gap-3 empty:hidden sm:grid-cols-2 sm:gap-4 ${KPI_WIDE_COLUMNS[kpiTiles] || "lg:grid-cols-3 xl:grid-cols-5"} ${kpiTiles === 0 ? "hidden" : ""}`}
            >
              {kpis.map(({ widget: Widget }, index) => (
                // `contents`: a KPI widget may paint several tiles, each its own grid cell.
                <div key={index} data-dashboard-slot="kpi" className="contents">
                  <Widget />
                </div>
              ))}
            </div>
          )}
          {panels.length > 0 && (
            <div className="grid min-w-0 grid-flow-row-dense grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2 xl:grid-cols-3">
              {panels.map(({ widget: Widget, size }, index) => (
                // `empty:hidden`: a widget that self-gated to null takes no cell.
                <div key={index} data-dashboard-slot={size} className={`min-w-0 empty:hidden ${SPAN[size] ?? ""}`}>
                  <Widget />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default DashboardPage;
