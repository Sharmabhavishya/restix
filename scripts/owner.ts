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
