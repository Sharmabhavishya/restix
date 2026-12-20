import { cookies } from "next/headers";
import { after, NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { CLIENT_EVENTS, track } from "@/server/analytics";
import { getViewer } from "@/server/auth/viewer";
import { env } from "@/server/env";

// Lightweight per-instance fixed-window limiter so analytics beacons never contend on a shared Postgres
// rate_limits row (e.g. hundreds of students behind one campus Wi-Fi NAT IP).
const WINDOW_MS = 3_600_000;
const IP_LIMIT = 2_000;
const ACTOR_LIMIT = 180;
const buckets = new Map<string, { n: number; reset: number }>();

function hitLocal(key: string, limit: number): boolean {
  const now = Date.now();
  const cur = buckets.get(key);
  if (!cur || cur.reset <= now) {
    if (buckets.size > 4_000) {
      for (const [k, v] of buckets) if (v.reset <= now) buckets.delete(k);
    }
    buckets.set(key, { n: 1, reset: now + WINDOW_MS });
    return true;
  }
  if (cur.n >= limit) return false;
  cur.n++;
  return true;
}

// Page-view style events reported by the browser. The account comes from the session,
// never from the body; only a fixed set of events is accepted, and the only properties kept
// are two small numbers on searches. These counts are approximate by nature; outcome
// metrics use server-recorded events.
const body = z.object({
  name: z.enum(CLIENT_EVENTS),
  listingId: z.uuid().optional(),
  eventId: z.uuid().optional(),
  props: z.record(z.string(), z.unknown()).optional(),
});

const searchProps = z.object({
  filters: z.number().int().min(0).max(10),
  results: z.number().int().min(0).max(100_000),
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (origin) {
    // Same origin as the site, or as the host this request was sent to (127.0.0.1 vs localhost in dev).
    // A cross-site page can't make its own Origin match the Host the browser sends here.
    const host = request.headers.get("host");
    return origin === new URL(env().APP_URL).origin || origin === request.nextUrl.origin
      || (host !== null && URL.canParse(origin) && new URL(origin).host === host);
  }
  // No Origin header: only accept what the browser itself marks as same-origin (curl sends neither).
  return request.headers.get("sec-fetch-site") === "same-origin";
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return new NextResponse(null, { status: 403 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new NextResponse(null, { status: 400 });

  const viewer = await getViewer();
  const userId = viewer && viewer.access !== "no_profile" ? viewer.id : null;
  const aid = (await cookies()).get("restix_aid")?.value;
  const anonId = !userId && aid && UUID.test(aid) ? aid : null;
  // Signed-out visitors without an id (opted out via GPC/DNT) are not tracked at all.
  if (!userId && !anonId) return new NextResponse(null, { status: 204 });
  // Anonymous visitors only ever produce landing page views.
  if (!userId && parsed.data.name !== "landing_viewed") return new NextResponse(null, { status: 204 });

  // Anonymous ids are client-held, so anonymous traffic is also limited per network address (campus-NAT safe).
  const ip = request.headers.get("x-real-ip")?.trim() || request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
  const actorKey = userId ? `u:${userId}` : `a:${anonId}`;
  if ((!userId && !hitLocal(`ip:${ip}`, IP_LIMIT)) || !hitLocal(actorKey, ACTOR_LIMIT)) {
    return new NextResponse(null, { status: 429 });
  }

  const props = parsed.data.name === "search_performed" ? searchProps.safeParse(parsed.data.props) : null;
  const payload = {
    userId,
    anonId,
    listingId: userId ? parsed.data.listingId ?? null : null,
    eventId: userId ? parsed.data.eventId ?? null : null,
    props: props?.success ? props.data : undefined,
  };
  // Write after responding so page views return 204 immediately without holding a serverless request open.
  try {
    after(() => track(parsed.data.name, payload));
  } catch {
    await track(parsed.data.name, payload);
  }
  return new NextResponse(null, { status: 204 });
}
