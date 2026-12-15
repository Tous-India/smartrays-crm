import { useCallback, useEffect, useState } from "react";
import { fetchUserDropdown } from "../services/userDirectoryApi";

/**
 * `GET /users/dropdown` as a hook — shared across modules (Leads' owner
 * filter, Convert-to-Customer's project manager picker, and any future
 * "assign to" picker). Lives in the shared `src/hooks/` folder rather than
 * under a single module, matching §9's "shared hook" placement rule.
 *
 * A failure is kept in `error` (2026-12-15) so a picker can say so and offer
 * `refetch`. With `enabled` it asks each time that goes true, e.g. a form opening.
 */
export function useUserDirectory({ enabled = true } = {}) {
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(enabled);
  const [error, setError] = useState(null);

  const refetch = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await fetchUserDropdown();
      setUsers(response.data.data);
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

  return { users, isLoading, error, refetch };
}

export default useUserDirectory;
