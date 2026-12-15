import { useCallback, useEffect, useState } from "react";
import { listTeamOptions } from "../api/teamApi";

/**
 * Every active team, for the Team picker in New / Edit User (2026-12-15).
 * Unlike `useTeams` it keeps a failure (`error`) instead of turning it into an
 * empty list, and it asks again each time `enabled` goes true — when the form
 * opens — so a team made meanwhile is there.
 */
export function useTeamOptions({ enabled = true } = {}) {
  const [teams, setTeams] = useState([]);
  const [isLoading, setIsLoading] = useState(enabled);
  const [error, setError] = useState(null);

  const refetch = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await listTeamOptions();
      setTeams(response.data.data);
      setError(null);
    } catch (fetchError) {
      setError(fetchError);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (enabled) refetch();
  }, [enabled, refetch]);

  return { teams, isLoading, error, refetch };
}

export default useTeamOptions;
