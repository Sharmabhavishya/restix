// Part of the release step, once: before launch, the tickets that the owner and their testers (TEST_EMAILS,
// OWNER_EMAILS) put up while trying the site come down, and their open requests close. Taken down, not deleted: a
// moderator can still see and restore them. Returns counts only: build logs are kept.
import type postgres from "postgres";

export async function launchCleanup(sql: postgres.Sql, raw: string): Promise<string> {
  const emails = raw.split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return sql.begin(async (tx) => {
    const first = await tx`insert into restix_meta.migrations (name) values ('once:launch-cleanup') on conflict do nothing returning name`;
    if (!first.length) return "already done";
    if (!emails.length) return "no test accounts listed";
    const testers = tx`select user_id from restix.profile_private where lower(email) = any(${emails})`;
    const closed = await tx`update restix.inquiries set status = 'closed'
      where (buyer_id in (${testers}) or seller_id in (${testers})) and status in ('pending', 'accepted') returning id`;
    const down = await tx`update restix.ticket_listings set status = 'removed', status_reason = 'Test ticket, taken down before launch', version = version + 1
      where seller_id in (${testers}) and status in ('draft', 'active', 'paused', 'pending_review') returning id`;
    return `${down.length} test tickets taken down, ${closed.length} requests closed`;
  });
}
