import { NextResponse } from "next/server";
import { systemQuery } from "@/server/db";

// Called every few minutes by the database itself (scripts/warm.ts schedules it with pg_cron), so a server and its
// database connection are already awake when a student taps. Says nothing and changes nothing.
export const dynamic = "force-dynamic";

export async function GET() {
  try { await systemQuery((sql) => sql`select 1`); } catch { /* still warms the server */ }
  return new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
