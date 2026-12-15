import { useCallback, useEffect, useState } from "react";
import { getOrgOptions } from "../api/orgOptionsApi";
import { BUILT_IN_DEPARTMENTS, BUILT_IN_DESIGNATIONS } from "../constants/orgOptions.constants";

/**
 * Designations and departments (owner, 2026-12-14): the built-ins at once,
 * then the server's list (built-ins + the admin's additions) when it lands.
 * A failed fetch keeps the built-ins — a picker with the standard values is
 * better than an empty one — and `error` says the added ones are missing
 * (2026-12-15).
 */
export function useOrgOptions({ enabled = true } = {}) {
  const [designations, setDesignations] = useState(BUILT_IN_DESIGNATIONS);
  const [departments, setDepartments] = useState(BUILT_IN_DEPARTMENTS);
  const [isLoading, setIsLoading] = useState(enabled);
  const [error, setError] = useState(null);

  const refetch = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await getOrgOptions();
      const data = response?.data?.data;
      if (Array.isArray(data?.designations) && data.designations.length) setDesignations(data.designations);
      if (Array.isArray(data?.departments) && data.departments.length) setDepartments(data.departments);
      setError(null);
    } catch (fetchError) {
      // Keep the built-ins.
      setError(fetchError);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (enabled) refetch();
  }, [enabled, refetch]);

  return { designations, departments, isLoading, error, refetch };
}

export default useOrgOptions;
