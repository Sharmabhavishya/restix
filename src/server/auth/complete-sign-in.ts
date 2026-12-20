import "server-only";
import { cleanText, containsContactDetails } from "@/lib/validation";
import { emailDomain, isAllowedDomain, isAllowedEmail } from "@/lib/email-domain";
import { asSystem } from "../db";
import { env } from "../env";
import { track } from "../analytics";
import { siteSettings } from "../site-settings";

export interface ProviderIdentity {
  id: string;
  email: string;
  /** Taken from the auth provider's verified data, never from user input. */
  emailVerified: boolean;
  fullName?: string | null;
}

export type SignInResult =
  | { ok: true; isNew: boolean; onboarded: boolean }
  | { ok: false; reason: "unverified_email" | "domain_not_allowed" | "college_not_configured" | "joining_paused" | "closed" };

function defaultDisplayName(identity: ProviderIdentity): string {
  // Strip control, bidi and zero-width characters so a name can't be disguised or reordered.
  const fromName = cleanText((identity.fullName ?? "").replace(/\p{Cf}/gu, "")).replace(/\s+/g, " ").trim();
  if (fromName.length >= 2 && !containsContactDetails(fromName)) return fromName.slice(0, 40);
  return identity.email.split("@")[0].replace(/[._-]+/g, " ").slice(0, 40) || "Student";
}

/**
 * Runs after the auth provider has authenticated someone (Google via Supabase, or the
 * local dev sign-in). This is where the institutional rules are enforced: a verified
 * email on an allowed domain that maps to a configured college. Only then is a profile
 * created or marked verified.
 */
export async function completeSignIn(identity: ProviderIdentity): Promise<SignInResult> {
  if (!identity.emailVerified) return { ok: false, reason: "unverified_email" };
  const { allowedDomains, testEmails, ownerEmails, DEFAULT_COLLEGE_SLUG } = env();
  if (!isAllowedEmail(identity.email, allowedDomains, testEmails)) return { ok: false, reason: "domain_not_allowed" };
  const domain = emailDomain(identity.email)!;
  const email = identity.email.trim().toLowerCase();

  const isOwner = ownerEmails.includes(email);
  const { joiningOn } = await siteSettings();

  const result = await asSystem(async (tx) => {
    // The college is the one whose domain matches exactly, or whose domain family the address is
    // under (smail.iitm.ac.in -> iitm.ac.in); the longest match wins, so a campus domain such as
    // goa.bits-pilani.ac.in beats a wider one. A tester's domain belongs to no college; they join
    // the default one.
    let [college] = isAllowedDomain(domain, allowedDomains)
      ? await tx<{ collegeId: string }[]>`
          select college_id from restix.college_email_domains
          where domain = ${domain}
             or (include_subdomains and right(${domain}, length(domain) + 1) = '.' || domain)
          order by length(domain) desc
          limit 1`
      : DEFAULT_COLLEGE_SLUG
        ? await tx<{ collegeId: string }[]>`select id as college_id from restix.colleges where slug = ${DEFAULT_COLLEGE_SLUG} limit 1`
        : [];
    if (!college && !isAllowedDomain(domain, allowedDomains) && (isOwner || !DEFAULT_COLLEGE_SLUG)) {
      [college] = await tx<{ collegeId: string }[]>`
        select id as college_id from restix.colleges order by created_at asc limit 1`;
    }
    if (!college) return { ok: false as const, reason: "college_not_configured" as const };

    const [existing] = await tx<{ emailVerifiedAt: Date | null; onboardedAt: Date | null; closedAt: Date | null }[]>`
      select email_verified_at, onboarded_at, closed_at from restix.profiles where id = ${identity.id} for update`;
    if (!existing) {
      if (!joiningOn && !isOwner) return { ok: false as const, reason: "joining_paused" as const };
      await tx`insert into restix.profiles (id, college_id, display_name, email_verified_at)
               values (${identity.id}, ${college.collegeId}, ${defaultDisplayName(identity)}, now())
               on conflict (id) do nothing`;
      // Email alerts start on: the welcome email and the privacy page say so, and one tap in Account stops them.
      await tx`insert into restix.profile_private (user_id, email, email_alerts) values (${identity.id}, ${email}, true)
               on conflict (user_id) do nothing`;
      return { ok: true as const, isNew: true, newlyVerified: true, onboarded: false };
    }
    if (existing.closedAt) return { ok: false as const, reason: "closed" as const };
    await tx`update restix.profiles set email_verified_at = coalesce(email_verified_at, now()), last_seen_at = now(),
               display_name = case when name_by_owner then display_name else ${defaultDisplayName(identity)} end
             where id = ${identity.id}`;
    await tx`update restix.profile_private set email = ${email} where user_id = ${identity.id}`;
    return { ok: true as const, isNew: false, newlyVerified: existing.emailVerifiedAt === null, onboarded: existing.onboardedAt !== null };
  });

  if (!result.ok) return result;
  if (isOwner) await makeOwner(identity.id);
  if (result.newlyVerified) await track("email_verified", { userId: identity.id });
  await track("signed_in", { userId: identity.id });
  return { ok: true, isNew: result.isNew, onboarded: result.onboarded };
}

/** An address in OWNER_EMAILS runs the whole site. Google confirmed the address above; nothing a person types gets here. */
async function makeOwner(userId: string): Promise<void> {
  await asSystem(async (tx) => {
    const done = await tx`
      insert into restix.admin_roles (user_id, role, platform) values (${userId}, 'admin', true)
      on conflict (user_id) do update set role = 'admin', platform = true where not admin_roles.platform returning user_id`;
    if (done.length) await tx`insert into restix.moderation_actions (actor_id, action, reason, user_id, metadata)
      values (null, 'grant_role', 'Runs ResTix (OWNER_EMAILS)', ${userId}, ${tx.json({ to: "platform" })})`;
  });
}

/** Local dev sign-in needs an auth.users row, which Supabase would normally own. Never used with Supabase. */
export async function ensureDevAuthUser(identity: ProviderIdentity): Promise<void> {
  await asSystem((tx) => tx`
    insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data)
    values (${identity.id}, ${identity.email}, ${identity.emailVerified ? new Date() : null},
            ${tx.json({ full_name: identity.fullName ?? null })})
    on conflict (id) do nothing`);
}
