import { useEffect, useRef } from "react";
import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useCachedQuery } from "./useCachedQuery";
import { browserTimeZone } from "../lib/dates";

/**
 * Settings for the signed-in account, with a one-time bootstrap.
 *
 * The first live sync after sign-up creates the built-in settings row using the
 * browser's timezone. Offline (or before the first sync) the last cached
 * settings are shown instead.
 */
export function useSettings() {
  const query = useCachedQuery(api.settings.current);
  const ensure = useMutation(api.settings.ensure);
  const requested = useRef(false);

  useEffect(() => {
    if (!query.isLive || query.data !== null || requested.current) {
      return;
    }
    requested.current = true;
    void ensure({ timezone: browserTimeZone() }).catch(() => {
      requested.current = false;
    });
  }, [ensure, query.data, query.isLive]);

  return query;
}
