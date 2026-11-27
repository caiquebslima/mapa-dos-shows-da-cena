"use client";

import { useSyncExternalStore } from "react";
import { dayKey } from "@/lib/dates";

const noop = () => () => {};

/** Today's São Paulo day key. The server (and hydration) use the day the cached data was built. */
export function useToday(serverToday: string): string {
  return useSyncExternalStore(
    noop,
    () => dayKey(new Date()),
    () => serverToday,
  );
}
