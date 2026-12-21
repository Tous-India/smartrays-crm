import { useEffect, useState } from "react";
import { getWhoIsOff } from "./api/leaveApi";

/** Today in India as YYYY-MM-DD (leave days are India days). */
export function indiaToday(now = new Date()) {
  return now.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

export function addDays(key, days) {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const fmt = (key, opts) => new Date(`${key}T00:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", ...opts });
/** "23 Dec" */
export const shortDate = (key) => fmt(key, { day: "numeric", month: "short" });
/** "Tue 22 Dec" */
export const dayDate = (key) => fmt(key, { weekday: "short", day: "numeric", month: "short" });

const KIND = { half: "Half day", short: "Short leave" };

/** For "On leave today": "till 23 Dec" / "Half day" / "Short leave" / "Today". */
export function todayLabel(person, today) {
  if (KIND[person.kind]) return KIND[person.kind];
  return person.to > today ? `till ${shortDate(person.to)}` : "Today";
}

/** For a day range: "Tue 22 Dec", "Tue 22 – Thu 24 Dec", plus "· Half day". */
export function rangeLabel(person) {
  const days = person.from === person.to ? dayDate(person.from) : `${dayDate(person.from).replace(/ \w+$/, "")} – ${dayDate(person.to)}`;
  return KIND[person.kind] ? `${days} · ${KIND[person.kind]}` : days;
}

export function initials(name = "") {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join("") || "?";
}

/** Today + the next `days` days; split into today and later. */
export function useWhoIsOff(days = 7) {
  const [state, setState] = useState({ isLoading: true, error: null, today: [], later: [], todayKey: indiaToday() });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    const todayKey = indiaToday();
    getWhoIsOff({ from: todayKey, to: addDays(todayKey, days - 1) })
      .then((res) => {
        if (!alive) return;
        const people = res.data.data.people || [];
        setState({
          isLoading: false,
          error: null,
          todayKey,
          today: people.filter((p) => p.from <= todayKey && p.to >= todayKey),
          later: people.filter((p) => p.from > todayKey),
        });
      })
      .catch((error) => alive && setState((s) => ({ ...s, isLoading: false, error })));
    return () => {
      alive = false;
    };
  }, [days, tick]);
  return { ...state, refetch: () => setTick((t) => t + 1) };
}
