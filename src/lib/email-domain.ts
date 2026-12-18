// The single place that decides whether an email address belongs to an allowed
// institutional domain. Two kinds of allowlist entry:
//   "snu.edu.in"     exact: only addresses @snu.edu.in.
//   "*.iitm.ac.in"   a domain family: @iitm.ac.in and any address under it, such as
//                    @smail.iitm.ac.in (only the institute can create its own subdomains).
// Never substring matching: "snu.edu.in.evil.com" and "evilsnu.edu.in" are always rejected,
// and "x.snu.edu.in" is rejected unless the entry is a family. A family must be one institute's own domain:
// never a shared ending such as "*.ac.in", "*.edu.in" or "*.edu" (that would let in a whole country), but a two-part
// institute domain such as "*.manipal.edu" is fine. Alumni addresses
// ("alumni.iitm.ac.in", "x.alumni2.iitb.ac.in") are not part of it: ResTix is for students.

// Endings that many institutes share, so a family on one of them is never one institute. A family needs a name
// in front of one of these (iitm.ac.in) or in front of a top-level domain (manipal.edu).
const SHARED = new Set(["ac", "edu", "co", "gov", "org", "net", "res", "nic", "gen", "ind", "firm", "mil", "sch", "com"]);

const DOMAIN_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

export function parseDomainList(raw: string): string[] {
  const domains = raw
    .split(",")
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
  for (const d of domains) {
    const base = d.startsWith("*.") ? d.slice(2) : d;
    if (!DOMAIN_RE.test(base)) throw new Error(`Invalid email domain in allowlist: "${d}"`);
    const labels = base.split(".");
    if (d !== base && (labels.length < 2 || (labels.length === 2 && SHARED.has(labels[0])))) {
      throw new Error(`Domain family "${d}" is too broad: give the institute's own domain, e.g. "*.iitk.ac.in"`);
    }
  }
  if (domains.length === 0) throw new Error("The email domain allowlist is empty");
  return [...new Set(domains)];
}

/**
 * Whether a domain (already lower-cased, from emailDomain) is on the allowlist, exactly or as part
 * of a domain family. Alumni subdomains never match a family.
 */
export function isAllowedDomain(domain: string, allowedDomains: readonly string[]): boolean {
  for (const entry of allowedDomains) {
    if (!entry.startsWith("*.")) {
      if (domain === entry) return true;
      continue;
    }
    const base = entry.slice(2);
    if (domain === base) return true;
    if (domain.endsWith(`.${base}`)) {
      const extra = domain.slice(0, -(base.length + 1)).split(".");
      if (!extra.some((label) => label.startsWith("alumni"))) return true;
    }
  }
  return false;
}

/** The single domain for Google's account-picker hint, or null when the allowlist has more than one. */
export function singleExactDomain(allowedDomains: readonly string[]): string | null {
  return allowedDomains.length === 1 && !allowedDomains[0].startsWith("*.") ? allowedDomains[0] : null;
}

/** Returns the lower-cased domain of a syntactically plausible address, or null. */
export function emailDomain(email: string): string | null {
  const trimmed = email.trim().toLowerCase();
  const at = trimmed.lastIndexOf("@");
  if (at <= 0 || at !== trimmed.indexOf("@") || at === trimmed.length - 1) return null;
  const domain = trimmed.slice(at + 1);
  return DOMAIN_RE.test(domain) ? domain : null;
}

/**
 * Exact addresses let in on top of the domains: temporary testers (TEST_EMAILS). Whole
 * addresses only, compared after trimming and lower-casing; anything malformed is refused.
 */
export function parseEmailList(raw: string | undefined): string[] {
  const emails = (raw ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  for (const e of emails) {
    if (!emailDomain(e)) throw new Error(`Invalid email in tester list: "${e}"`);
  }
  return [...new Set(emails)];
}

export function isAllowedEmail(email: string, allowedDomains: readonly string[], allowedEmails: readonly string[] = []): boolean {
  const domain = emailDomain(email);
  if (domain === null) return false;
  return isAllowedDomain(domain, allowedDomains) || allowedEmails.includes(email.trim().toLowerCase());
}
