// Part of the release step: the database calls the site every 4 minutes, so a sleeping server doesn't make the next
// student wait 1 to 2 seconds. Uses Supabase's own pg_cron and pg_net, both free. A database without them (the local
// one) is left as it is: this never fails a release.
import type postgres from "postgres";

export async function keepWarm(sql: postgres.Sql, appUrl: string | undefined): Promise<string> {
  if (!appUrl?.startsWith("https://")) return "skipped: no public address";
  const [has] = await sql<{ cron: boolean; net: boolean }[]>`
    select exists (select 1 from pg_available_extensions where name = 'pg_cron') as cron,
           exists (select 1 from pg_available_extensions where name = 'pg_net') as net`;
  if (!has.cron || !has.net) return "skipped: this database has no pg_cron or pg_net";
  try {
    await sql`create extension if not exists pg_cron with schema pg_catalog`;
    await sql`create extension if not exists pg_net with schema extensions`;
    // Two calls: /api/warm wakes the database connection; /privacy goes through the proxy and draws a whole page, so
    // the page renderer is awake too (a bare API route loads only its own small code).
    const url = (path: string) => new URL(path, appUrl).href.replace(/'/g, "");
    const command = `select net.http_get(url := '${url("/api/warm")}', timeout_milliseconds := 10000), net.http_get(url := '${url("/privacy")}', timeout_milliseconds := 10000)`;
    // Same name again replaces the old schedule.
    await sql`select cron.schedule('restix-keep-warm', '*/4 * * * *', ${command})`;
    return "every 4 minutes";
  } catch (e) {
    return `not set (${(e as Error).message.slice(0, 120)})`;
  }
}
