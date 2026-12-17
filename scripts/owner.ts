// Part of the release step: the one admin ResTix has becomes its platform admin, who sees and runs every
// college. A college admin sees only their own college's students, which made new IIT and BITS students look
// missing. Runs once. With no admin, or several, it changes nothing: a person has to choose
// (npm run admin:grant -- <email> platform). Returns counts only, never a name or an address: build logs are kept.
import type postgres from "postgres";

export async function makeOwner(sql: postgres.Sql): Promise<string> {
  return sql.begin(async (tx) => {
    const admins = await tx<{ user_id: string; platform: boolean }[]>`select user_id, platform from restix.admin_roles where role = 'admin' for update`;
    if (admins.some((a) => a.platform)) return "already set";
    if (admins.length !== 1) return `not set: ${admins.length} admins, so someone has to choose`;
    await tx`update restix.admin_roles set platform = true where user_id = ${admins[0].user_id}`;
    await tx`insert into restix.moderation_actions (actor_id, action, reason, user_id, metadata)
             values (null, 'grant_role', 'The only admin now runs every college (release step)', ${admins[0].user_id}, ${tx.json({ to: "platform" })})`;
    return "the only admin now runs every college";
  });
}

/** Gives the role to owners (OWNER_EMAILS) who joined before it was theirs. The rest get it when they sign in. */
export async function makeListedOwners(sql: postgres.Sql, raw: string | undefined): Promise<string> {
  const emails = (raw ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (!emails.length) return "none listed";
  return sql.begin(async (tx) => {
    const done = await tx<{ user_id: string }[]>`
      insert into restix.admin_roles (user_id, role, platform)
      select pp.user_id, 'admin', true from restix.profile_private pp join restix.profiles p on p.id = pp.user_id
      where lower(pp.email) = any(${emails}) and p.email_verified_at is not null
      on conflict (user_id) do update set role = 'admin', platform = true where not admin_roles.platform returning user_id`;
    for (const { user_id } of done) await tx`insert into restix.moderation_actions (actor_id, action, reason, user_id, metadata)
      values (null, 'grant_role', 'Runs ResTix (OWNER_EMAILS)', ${user_id}, ${tx.json({ to: "platform" })})`;
    return `${emails.length} listed, ${done.length} given the role now`;
  });
}
