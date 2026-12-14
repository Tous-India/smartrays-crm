import { useCallback, useEffect, useState } from "react";
import { getOrgOptions } from "../api/orgOptionsApi";
import { BUILT_IN_DEPARTMENTS, BUILT_IN_DESIGNATIONS } from "../constants/orgOptions.constants";

/**
 * Designations and departments (owner, 2026-12-14): the built-ins at once,
 * then the server's list (built-ins + the admin's additions) when it lands.
 * A failed fetch keeps the built-ins — a picker with the standard values is
 * better than an empty one.
 */
export function useOrgOptions() {
  const [designations, setDesignations] = useState(BUILT_IN_DESIGNATIONS);
  const [departments, setDepartments] = useState(BUILT_IN_DEPARTMENTS);
  const [isLoading, setIsLoading] = useState(true);

  const refetch = useCallback(async () => {
    try {
      const response = await getOrgOptions();
      const data = response?.data?.data;
      if (Array.isArray(data?.designations) && data.designations.length) setDesignations(data.designations);
      if (Array.isArray(data?.departments) && data.departments.length) setDepartments(data.departments);
    } catch {
      // Keep the built-ins.
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refetch();
  }, [refetch]);

  return { designations, departments, isLoading, refetch };
}

export default useOrgOptions;
