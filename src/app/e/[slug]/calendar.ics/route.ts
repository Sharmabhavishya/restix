import { publicEventBySlug } from "@/server/events";
import { env } from "@/server/env";
import { buildIcs } from "@/lib/ics";

// "Add to calendar" for an event. Reads through the same public, vetted lookup as the shared
// event page (/e/[slug]), so sample, hidden, past and cancelled events are a 404 here too. The
// file carries only the event itself: name, time, venue and its ResTix address.
export async function GET(_req: Request, ctx: RouteContext<"/e/[slug]/calendar.ics">) {
  const { slug } = await ctx.params;
  const event = await publicEventBySlug(slug);
  if (!event || event.dateTentative) return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  const base = env().APP_URL.replace(/\/+$/, "");
  const body = buildIcs(
    {
      id: event.id,
      name: event.name,
      venue: event.venue,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
      url: `${base}/events/${event.slug}`,
    },
    new Date(),
  );
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${event.slug}.ics"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
