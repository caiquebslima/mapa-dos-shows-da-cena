import "server-only";
import { revalidatePath, revalidateTag } from "next/cache";

/** Expires every cached public page now (after admin changes, the midnight cron, imports). */
export function revalidateAll() {
  revalidateTag("content", { expire: 0 });
  revalidatePath("/", "layout");
  // The sitemap isn't under the layout: without this it kept the build's (empty) data for a day.
  revalidatePath("/sitemap.xml");
}
