import type { Instrumentation } from "next";

/** Server errors also go to the admin's inbox (at most one an hour per page; see server/alerts.ts). */
export const onRequestError: Instrumentation.onRequestError = async (err, _request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { alertError } = await import("@/server/alerts");
    // The route pattern, not the address: an address can carry ids or search words.
    await alertError(context.routePath, err instanceof Error ? err.message : "Unknown error");
  } catch { /* reporting must never cause another error */ }
};
