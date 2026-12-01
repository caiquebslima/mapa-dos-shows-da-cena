"use server";

import { headers } from "next/headers";
import { isAdminSession } from "@/lib/auth/admin";
import { trackServer } from "@/lib/analytics-server";
import { revalidateAll } from "@/lib/revalidate";
import { handleSubmission, type SubmissionResult } from "@/lib/submissions/submit";
import { verifyTurnstile } from "@/lib/submissions/turnstile";

export async function submitEvent(input: unknown): Promise<SubmissionResult> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip");
  const isAdmin = await isAdminSession();
  const result = await handleSubmission(input, {
    ip,
    isAdmin,
    verifyCaptcha: verifyTurnstile,
    onPublished: revalidateAll,
  });
  // Counted here, not in the browser: ad blockers and refused tracking can't hide a submission.
  trackServer(
    "submission_received",
    result.ok
      ? { result: result.status, by_admin: isAdmin }
      : { result: "invalid", fields: Object.keys(result.errors).join(","), by_admin: isAdmin },
  );
  return result;
}
