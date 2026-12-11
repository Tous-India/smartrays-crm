import { useCallback, useEffect, useState } from "react";
import { listProjects } from "./api/projectApi";

export const STATUS_FILTERS = [
  { value: "ongoing", label: "Ongoing" },
  { value: "completed", label: "Completed" },
  { value: "", label: "All" },
];

/** Projects for the given filters (empty values dropped), reloadable. */
export function useProjectList(filters, enabled = true) {
  const [projects, setProjects] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const key = JSON.stringify(filters);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params = Object.fromEntries(Object.entries(JSON.parse(key)).filter(([, value]) => value));
      const response = await listProjects(params);
      setProjects(response.data.data);
    } catch (loadError) {
      setError(loadError);
    } finally {
      setIsLoading(false);
    }
  }, [key]);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);

  return { projects, isLoading, error, reload: load };
}
