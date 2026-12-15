import { useCallback, useEffect, useState } from "react";
import { listProjects } from "./api/projectApi";

export const STATUS_FILTERS = [
  { value: "ongoing", label: "Ongoing" },
  { value: "paused", label: "On hold" },
  { value: "completed", label: "Completed" },
  { value: "", label: "All" },
];

/** Only the filters that are set. */
export function setFiltersOnly(filters) {
  return Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
}

const has = (text, words) => String(text || "").toLowerCase().includes(words);

/**
 * Projects for the given filters, reloadable (also when `reloadToken`
 * changes). Search and Overdue narrow the loaded rows as you type; the server
 * knows the same two, for the download.
 */
export function useProjectList({ search, overdue, ...filters }, enabled = true, reloadToken = 0) {
  const [projects, setProjects] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const key = JSON.stringify(filters);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await listProjects(setFiltersOnly(JSON.parse(key)));
      setProjects(response.data.data);
    } catch (loadError) {
      setError(loadError);
    } finally {
      setIsLoading(false);
    }
  }, [key]);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load, reloadToken]);

  const words = (search || "").trim().toLowerCase();
  const shown = projects.filter(
    (project) =>
      (!words || has(project.name, words) || has(project.customerId?.companyName, words) || has(project.site, words)) &&
      (!overdue || project.money?.overdue)
  );

  return { projects: shown, isLoading, error, reload: load };
}
