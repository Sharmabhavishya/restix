import "server-only";
import { systemQuery } from "./db";

export interface SiteSettings { sellingOn: boolean; requestsOn: boolean; joiningOn: boolean; emailsOn: boolean; notice: string | null }

export const SELLING_PAUSED = "Selling is paused for now. Nothing you typed is lost, so try again later.";
export const REQUESTS_PAUSED = "New requests are paused for now. Try again later.";

const OPEN: SiteSettings = { sellingOn: true, requestsOn: true, joiningOn: true, emailsOn: true, notice: null };
const KEEP_MS = 10_000;
let kept: { at: number; value: SiteSettings } | null = null;

/**
 * What the owner has switched off, and the message for every page. systemQuery: it is one public row that signed-out
 * pages need too. Kept for ten seconds per server, because every page asks. If it can't be read the site stays open
 * here; the database still enforces the pauses.
 */
export async function siteSettings(): Promise<SiteSettings> {
  if (kept && Date.now() - kept.at < KEEP_MS) return kept.value;
  try {
    const [row] = await systemQuery((sql) => sql<SiteSettings[]>`select selling_on, requests_on, joining_on, emails_on, notice from restix.site_settings`);
    kept = { at: Date.now(), value: row ?? OPEN };
  } catch (err) {
    console.error("site settings unreadable", err instanceof Error ? err.message : err);
    return kept?.value ?? OPEN;
  }
  return kept.value;
}

/** After a change, so whoever made it sees it at once. */
export function forgetSiteSettings(): void { kept = null; }
