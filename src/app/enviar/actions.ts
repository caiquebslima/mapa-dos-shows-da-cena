"use server";

import { headers } from "next/headers";
import { isAdminSession } from "@/lib/auth/admin";
import { revalidateAll } from "@/lib/revalidate";
import { handleSubmission, type SubmissionResult } from "@/lib/submissions/submit";
import { verifyTurnstile } from "@/lib/submissions/turnstile";

export async function submitEvent(input: unknown): Promise<SubmissionResult> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip");
  return handleSubmission(input, {
    ip,
    isAdmin: await isAdminSession(),
    verifyCaptcha: verifyTurnstile,
    onPublished: revalidateAll,
  });
}
