import { useEffect, useState } from "react";
import apiClient from "../api/apiClient";
import { API_PATHS } from "../constants/api.constants";
import { setAddedDepartments } from "../modules/hr/hr.utils";

/**
 * Loads `GET /org-options` once per app run so departmentLabel() can show the
 * admin's own label for a department added on the web (owner, 14 Dec). Any
 * screen that shows departments calls this; the screen re-renders once the
 * list arrives. A failure is quiet: departmentLabel() still shows words.
 */
let loaded = false;
let inFlight = null;

function useDepartmentLabels() {
  const [, setVersion] = useState(0);

  useEffect(() => {
    if (loaded) return undefined;

    let cancelled = false;
    inFlight =
      inFlight ||
      apiClient
        .get(API_PATHS.ORG_OPTIONS)
        .then((response) => {
          setAddedDepartments(response?.data?.data?.departments);
          loaded = true;
        })
        .catch(() => {})
        .finally(() => {
          inFlight = null;
        });

    inFlight.then(() => {
      if (!cancelled) setVersion((version) => version + 1);
    });

    return () => {
      cancelled = true;
    };
  }, []);
}

/** Tests and sign-out: load the list again next time. */
export function clearDepartmentLabelsCache() {
  loaded = false;
  inFlight = null;
  setAddedDepartments([]);
}

export default useDepartmentLabels;
