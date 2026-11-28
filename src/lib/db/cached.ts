import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import {
  getBandIndex,
  getBandOptions,
  getBandPage,
  getHomeData,
  getShowPage,
  getVenuePage,
} from "./queries";

// Cached public reads. "now" is captured when the cache entry is built; the midnight cron
// (and admin changes) expire the "content" tag, so "today" stays correct.

export async function cachedHomeData() {
  "use cache";
  cacheLife("daily");
  cacheTag("content");
  return getHomeData(new Date());
}

export async function cachedVenuePage(slug: string) {
  "use cache";
  cacheLife("daily");
  cacheTag("content");
  return getVenuePage(slug, new Date());
}

export async function cachedBandPage(slug: string) {
  "use cache";
  cacheLife("daily");
  cacheTag("content");
  return getBandPage(slug, new Date());
}

export async function cachedBandIndex() {
  "use cache";
  cacheLife("daily");
  cacheTag("content");
  return getBandIndex();
}

export async function cachedBandOptions() {
  "use cache";
  cacheLife("daily");
  cacheTag("content");
  return getBandOptions();
}

export async function cachedShowPage(id: string) {
  "use cache";
  cacheLife("daily");
  cacheTag("content");
  return getShowPage(id, new Date());
}
