import { unstable_isUnrecognizedActionError } from "next/navigation";

// After a release, a tab that was already open still has the old buttons, and the server no longer knows
// them: every tap fails until the page is loaded again.
export const STALE_PAGE = "ResTix was just updated. Reload the page, then try again.";
export const isStalePage = (e: unknown): boolean => unstable_isUnrecognizedActionError(e);
