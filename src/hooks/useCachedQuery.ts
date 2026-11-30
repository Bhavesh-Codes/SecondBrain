import { useEffect, useState } from "react";
import { useQuery } from "convex/react";
import {
  getFunctionName,
  type FunctionReference,
  type OptionalRestArgs,
} from "convex/server";
import { api } from "../../convex/_generated/api";
import { readCache, writeCache } from "../lib/cache";

interface CachedEntry {
  key: string;
  value: unknown;
}

/**
 * Convex `useQuery` plus an IndexedDB snapshot.
 *
 * - `data` is live data once the subscription answers, otherwise the last
 *   saved snapshot for this user and query.
 * - `isLive` is false while only a snapshot is shown; write controls should be
 *   disabled in that window.
 */
export function useCachedQuery<Query extends FunctionReference<"query">>(
  query: Query,
  ...args: OptionalRestArgs<Query>
): {
  data: Query["_returnType"] | undefined;
  isLive: boolean;
} {
  const live = useQuery(query, ...args);
  const viewer = useQuery(api.users.viewer);
  const userId = viewer?.id;

  const firstArg = args[0];
  const skipped = firstArg === "skip";
  const argumentKey = skipped ? null : JSON.stringify(firstArg ?? null);
  const cacheKey =
    userId !== undefined && argumentKey !== null
      ? `${userId}:${getFunctionName(query)}:${argumentKey}`
      : null;

  const [cached, setCached] = useState<CachedEntry | null>(null);

  useEffect(() => {
    if (cacheKey === null) {
      return;
    }
    let cancelled = false;
    void readCache<Query["_returnType"]>(cacheKey).then((value) => {
      if (!cancelled && value !== undefined) {
        setCached({ key: cacheKey, value });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [cacheKey]);

  useEffect(() => {
    if (cacheKey !== null && live !== undefined) {
      void writeCache(cacheKey, live);
    }
  }, [cacheKey, live]);

  const data =
    live !== undefined
      ? live
      : cached !== null && cached.key === cacheKey
        ? (cached.value as Query["_returnType"])
        : undefined;

  return { data, isLive: live !== undefined };
}
