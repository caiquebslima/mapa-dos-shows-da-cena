import type { Instrumentation } from "next";

/** Server errors to PostHog's error tracking (decision 54), with the route they came from. Only the
 * Node.js runtime: posthog-node doesn't run on the edge. */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { reportServerError } = await import("@/lib/analytics-server");
  await reportServerError(err, {
    // The path without its query string, which can hold search text.
    path: request.path.split("?")[0],
    method: request.method,
    route: context.routePath,
    route_type: context.routeType,
    ...(typeof err === "object" && err && "digest" in err ? { digest: String(err.digest) } : {}),
  });
};
