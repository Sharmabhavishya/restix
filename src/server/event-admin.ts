import "server-only";
import { formatDateTime } from "@/lib/format";
import { deskMail, eventApprovedMail, type MailEvent } from "@/mail/mails";
import { z } from "zod";
import { cleanText, containsContactDetails } from "@/lib/validation";
import { parseRupees } from "@/lib/money";
import { fromLocalInput } from "@/lib/format";
import { asUser, pgCode, PG, type Tx } from "./db";
import type { Cover } from "./event-covers";
import { allow } from "./rate-limit";
import { alertAdmin, alertStudent } from "./alerts";
import type { EntryRule } from "@/lib/entry-rules";
import { FORMATS, type TicketFormat } from "@/lib/listing-rules";
import { parseLevels, SINGLE_LEVEL } from "@/lib/ticket-levels";

// Event management for moderators. Events are open to resale at any price by default; a
// moderator can add a restriction (face value only, or no resale) per event. Every change is
// written to the moderation log.

export const EVENT_CATEGORIES = { fest: "Fest", concert: "Concert", party: "Party", prom: "Prom", workshop: "Workshop", sports: "Sports", other: "Other" } as const;

export const eventInput = z
  .object({
    name: z.string().transform(cleanText).pipe(z.string().min(2, "Name the event.").max(120)),
    slug: z.string().trim().toLowerCase().min(1, "Give it a web address, like spring-fest-night-2.").regex(/^[a-z0-9-]{2,80}$/, "Use lowercase letters, numbers and hyphens."),
    category: z.enum(Object.keys(EVENT_CATEGORIES) as [keyof typeof EVENT_CATEGORIES, ...(keyof typeof EVENT_CATEGORIES)[]]),
    venue: z.string().transform(cleanText).pipe(z.string().max(120)).optional().transform((v) => v || null),
    description: z.string().transform(cleanText).pipe(z.string().max(2000)).optional().transform((v) => v || null),
    startsAt: z.string().transform((v, ctx) => {
      const d = fromLocalInput(v);
      if (!d) { ctx.addIssue({ code: "custom", message: "Enter the start date and time." }); return z.NEVER; }
      return d;
    }),
    endsAt: z.string().optional().transform((v, ctx) => {
      if (!v) return null;
      const d = fromLocalInput(v);
      if (!d) { ctx.addIssue({ code: "custom", message: "Enter a valid end time." }); return z.NEVER; }
      return d;
    }),
    dateTentative: z.preprocess((v) => v === "on" || v === true || v === "true", z.boolean()).default(false),
    status: z.enum(["scheduled", "postponed", "cancelled", "completed"]),
    // The kind of ticket the whole event uses. Optional: blank means sellers pick for themselves.
    ticketFormat: z.preprocess((v) => v || null, z.enum(FORMATS as [TicketFormat, ...TicketFormat[]]).nullable()),
    // Optional in the form: no restriction chosen means resale is allowed at any price.
    transferPolicy: z.preprocess((v) => v || "allowed", z.enum(["allowed", "face_value_only", "prohibited", "unknown"])),
    policySource: z.string().transform(cleanText).pipe(z.string().max(300)).optional().transform((v) => v || null),
    ticketTypes: z.string().optional().transform((v, ctx) => {
      // One per line: "Night pass, 800" (face value optional)
      const lines = (v ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      const out: { name: string; faceValuePaise: number | null }[] = [];
      for (const line of lines) {
        const [rawName, rawPrice] = line.split(",").map((s) => s.trim());
        const name = cleanText(rawName ?? "");
        if (!name || name.length > 60) { ctx.addIssue({ code: "custom", message: `Ticket type "${line}" needs a name under 60 characters.` }); return z.NEVER; }
        const price = rawPrice ? parseRupees(rawPrice) : null;
        if (rawPrice && price === null) { ctx.addIssue({ code: "custom", message: `"${rawPrice}" isn't a valid price.` }); return z.NEVER; }
        out.push({ name, faceValuePaise: price });
      }
      return out;
    }),
    // Which default photo, when there's no cover of its own.
    photo: z.preprocess((v) => (v ? Number(v) : null), z.number().int().min(1).max(3).nullable()),
    entryRule: z.preprocess((v) => v || "unconfirmed", z.enum(["unconfirmed", "host_only", "any_college_id", "ticket_only"])),
    entryNote: z.string().transform(cleanText).pipe(z.string().max(200)).optional().transform((v) => v || null),
    reason: z.string().transform(cleanText).pipe(z.string().min(3, "Say briefly why (it goes in the moderation log).").max(1000)),
    // Who can see the event and buy tickets: own college (default), every college, or chosen ones.
    audience: z.preprocess((v) => v || "college", z.enum(["college", "all", "selected"])),
    audienceCollegeIds: z.array(z.uuid("Choose colleges from the list.")).max(250).optional().default([]),
  })
  .refine((v) => !v.endsAt || v.endsAt > v.startsAt, { path: ["endsAt"], message: "The end must be after the start." })
  .refine((v) => v.audience !== "selected" || v.audienceCollegeIds.length > 0, {
    path: ["audienceCollegeIds"],
    message: "Pick at least one other college, or keep the event to your college.",
  });
export type EventInput = z.output<typeof eventInput>;
/** An event write; without audience an edit keeps the event's current audience. */
export type EventWrite = Omit<EventInput, "audience" | "audienceCollegeIds" | "entryRule" | "entryNote" | "photo" | "dateTentative"> & {
  dateTentative?: boolean;
  photo?: number | null;
  entryRule?: EntryRule;
  entryNote?: string | null;
  audience?: EventInput["audience"];
  audienceCollegeIds?: string[];
};

/** The colleges a moderator can run events for: their own, or all of them for a platform admin. */
export async function hostColleges(modId: string): Promise<{ id: string; shortName: string; name: string }[]> {
  return asUser(modId, (tx) => tx<{ id: string; shortName: string; name: string }[]>`
    select id, short_name, name from restix.colleges where restix.moderates(id) order by id = restix.my_college_id() desc, short_name`);
}

type Result = { ok: true; id: string } | { ok: false; error: string };

export async function saveEvent(modId: string, hostId: string, input: EventWrite, eventId?: string): Promise<Result> {
  try {
    return await asUser(modId, async (tx): Promise<Result> => {
      let collegeId = hostId;
      let id = eventId;
      let before: Record<string, unknown> = {};
      let audience = input.audience ?? "college";
      if (id) {
        const [prev] = await tx<{ status: string; transferPolicy: string; audience: string; collegeId: string }[]>`
          select status, transfer_policy, audience, college_id from restix.events
          where id = ${id} and restix.moderates(college_id) for update`;
        if (!prev) return { ok: false, error: "Event not found." };
        collegeId = prev.collegeId; // an event never changes hands
        before = prev;
        audience = input.audience ?? (prev.audience as typeof audience);
        await tx`update restix.events set name = ${input.name}, slug = ${input.slug}, category = ${input.category},
                   venue = ${input.venue}, description = ${input.description}, starts_at = ${input.startsAt},
                   ends_at = ${input.endsAt}, date_tentative = case when ${input.dateTentative === undefined} then date_tentative else ${Boolean(input.dateTentative)} end, status = ${input.status}, transfer_policy = ${input.transferPolicy},
                   ticket_format = ${input.ticketFormat}, audience = ${audience},
                   photo = case when ${input.photo === undefined} then photo else ${input.photo ?? null} end,
                   entry_rule = coalesce(${input.entryRule ?? null}, entry_rule),
                   entry_note = case when ${input.entryRule === undefined} then entry_note else ${input.entryNote ?? null} end,
                   policy_source = ${input.policySource},
                   policy_updated_at = case when transfer_policy <> ${input.transferPolicy} or policy_source is distinct from ${input.policySource}
                                            then now() else policy_updated_at end
                 where id = ${id}`;
      } else {
        const [row] = await tx<{ id: string }[]>`
          insert into restix.events (college_id, slug, name, category, venue, description, starts_at, ends_at, date_tentative, status,
                                     transfer_policy, policy_source, policy_updated_at, ticket_format, audience, entry_rule, entry_note, photo, created_by)
          values (${collegeId}, ${input.slug}, ${input.name}, ${input.category}, ${input.venue}, ${input.description},
                  ${input.startsAt}, ${input.endsAt}, ${Boolean(input.dateTentative)}, ${input.status}, ${input.transferPolicy}, ${input.policySource},
                  ${input.policySource ? new Date() : null}, ${input.ticketFormat}, ${audience}, ${input.entryRule ?? "unconfirmed"}, ${input.entryNote ?? null}, ${input.photo ?? null}, ${modId})
          returning id`;
        id = row.id;
      }
      // Invited colleges (only for "selected"; the event's own college is always in).
      if (input.audience !== undefined) await tx`delete from restix.event_audience_colleges where event_id = ${id!}`;
      if (input.audience === "selected") {
        for (const c of new Set(input.audienceCollegeIds ?? [])) {
          if (c === collegeId) continue;
          await tx`insert into restix.event_audience_colleges (event_id, college_id)
                   select ${id!}, c.id from restix.colleges c where c.id = ${c}`;
        }
      }
      // If the event no longer includes some colleges: their sellers' live listings are paused, any
      // listing whose college filter has no invited colleges left is paused (so it isn't black-holed),
      // excluded colleges are pruned from listing_buyer_colleges, and waiting requests from excluded
      // buyers OR for excluded sellers are closed. Deals already agreed stay as they are.
      await tx`update restix.ticket_listings l
               set status = 'paused', status_reason = 'Paused: this event is no longer open to your college', version = version + 1
               where l.event_id = ${id!} and l.status in ('active', 'pending_review')
                 and not restix.college_sees_event(l.event_id, restix.user_college(l.seller_id))`;
      await tx`update restix.ticket_listings l
               set status = 'paused', status_reason = 'Paused: the colleges you limited this listing to can no longer see this event', version = version + 1
               where l.event_id = ${id!} and l.status in ('active', 'pending_review')
                 and exists (select 1 from restix.listing_buyer_colleges b where b.listing_id = l.id)
                 and not exists (select 1 from restix.listing_buyer_colleges b where b.listing_id = l.id and restix.college_sees_event(l.event_id, b.college_id))`;
      await tx`delete from restix.listing_buyer_colleges b
               using restix.ticket_listings l
               where b.listing_id = l.id and l.event_id = ${id!}
                 and not restix.college_sees_event(l.event_id, b.college_id)`;
      await tx`update restix.inquiries i set status = 'closed'
               where i.status = 'pending'
                 and i.listing_id in (select l.id from restix.ticket_listings l where l.event_id = ${id!})
                 and (not restix.college_can_buy(i.listing_id, restix.user_college(i.buyer_id))
                      or not restix.college_sees_event(${id!}, restix.user_college(i.seller_id)))`;
      // Ticket types: add new names, update face values; never delete one that listings use.
      for (const [i, t] of input.ticketTypes.entries()) {
        await tx`insert into restix.ticket_types (event_id, name, face_value_paise, sort_order)
                 values (${id!}, ${t.name}, ${t.faceValuePaise}, ${i})
                 on conflict (event_id, name) do update set face_value_paise = excluded.face_value_paise, sort_order = excluded.sort_order`;
      }
      const [{ count }] = await tx<{ count: number }[]>`select count(*)::int as count from restix.ticket_types where event_id = ${id!}`;
      if (count === 0) {
        await tx`insert into restix.ticket_types (event_id, name) values (${id!}, 'General')`;
      }
      // Listings for a newly prohibited event come down; for a newly unknown policy they go back to review.
      if (input.transferPolicy === "prohibited") {
        await tx`update restix.ticket_listings set status = 'removed', status_reason = 'The organisers do not allow resale for this event',
                   version = version + 1
                 where event_id = ${id!} and status in ('active', 'paused', 'pending_review')`;
      } else if (input.transferPolicy === "unknown") {
        await tx`update restix.ticket_listings set status = 'pending_review', version = version + 1
                 where event_id = ${id!} and status = 'active'`;
      } else if (input.transferPolicy === "face_value_only" && eventId) {
        // Capped at face value (including when a moderator lowers a ticket type's face value). Listings above
        // the cap go back to draft to reprice; ones with no face value on record go to review when newly capped.
        await tx`update restix.ticket_listings l set status = 'draft', published_at = null, version = version + 1,
                   status_reason = 'The organisers cap resale at face value. Lower the price to list it again.'
                 where l.event_id = ${id!} and l.status in ('active', 'paused', 'pending_review')
                   and (l.original_price_paise is null or l.asking_price_paise > l.original_price_paise
                        or l.asking_price_paise > coalesce((select t.face_value_paise from restix.ticket_types t where t.id = l.ticket_type_id), 2147483647))`;
        if (before.transferPolicy !== "face_value_only") {
          await tx`update restix.ticket_listings l set status = 'pending_review', version = version + 1
                   where l.event_id = ${id!} and l.status = 'active'
                     and (select t.face_value_paise from restix.ticket_types t where t.id = l.ticket_type_id) is null`;
        }
      }
      await tx`insert into restix.moderation_actions (actor_id, action, reason, event_id, metadata)
               values (${modId}, ${eventId ? "update_event" : "create_event"}, ${input.reason}, ${id!},
                       ${tx.json({ before, after: { status: input.status, transferPolicy: input.transferPolicy, audience, audienceColleges: audience === "selected" ? (input.audienceCollegeIds ?? []) : [] } } as never)})`;
      return { ok: true, id: id! };
    });
  } catch (err) {
    if (pgCode(err) === PG.uniqueViolation) return { ok: false, error: "Another event already uses that URL slug." };
    if (pgCode(err) === PG.insufficientPrivilege) return { ok: false, error: "You don't have permission to do that." };
    console.error("save event failed", err instanceof Error ? err.message : err);
    return { ok: false, error: "The event wasn't saved because of a server error." };
  }
}

export async function eventForEdit(modId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return asUser(modId, async (tx) => {
    const [e] = await tx<{
      id: string; name: string; slug: string; category: string; venue: string | null; description: string | null;
      startsAt: Date; endsAt: Date | null; dateTentative: boolean; status: string; transferPolicy: string; policySource: string | null; isFixture: boolean;
      coverVersion: number | null; listings: number; ticketFormat: TicketFormat | null;
      audience: "college" | "all" | "selected"; audienceCollegeIds: string[]; entryRule: EntryRule; entryNote: string | null; photo: number | null; collegeId: string; hostCollege: string;
    }[]>`select id, name, slug, category, venue, description, starts_at, ends_at, date_tentative, status, transfer_policy, policy_source, is_fixture,
           ticket_format, audience, entry_rule, entry_note, photo, college_id,
           (select hc.short_name from restix.colleges hc where hc.id = e.college_id) as host_college,
           coalesce((select array_agg(a.college_id) from restix.event_audience_colleges a where a.event_id = e.id), '{}') as audience_college_ids,
           (select version from restix.event_covers c where c.event_id = e.id) as cover_version,
           (select count(*)::int from restix.ticket_listings l where l.event_id = e.id) as listings
         from restix.events e
         -- Only the moderator's own college's events: events open to it are readable, not editable.
         where e.id = ${id} and (e.college_id = (select restix.my_college_id()) or (select restix.is_platform()))`;
    if (!e) return null;
    const types = await tx<{ name: string; faceValuePaise: number | null }[]>`
      select name, face_value_paise from restix.ticket_types where event_id = ${id} order by sort_order, name`;
    return { ...e, ticketTypes: types };
  });
}

export async function allEvents(modId: string) {
  return asUser(modId, (tx) => tx<{
    id: string; name: string; slug: string; startsAt: Date; dateTentative: boolean; status: string; transferPolicy: string; isFixture: boolean; category: string; coverVersion: number | null; photo: number | null; hostCollege: string;
    activeListings: number; pendingListings: number;
  }[]>`
    select e.id, e.name, e.slug, e.starts_at, e.date_tentative, e.status, e.transfer_policy, e.is_fixture, e.category, e.photo,
           (select hc.short_name from restix.colleges hc where hc.id = e.college_id) as host_college,
           (select version from restix.event_covers ec where ec.event_id = e.id) as cover_version,
           (select count(*)::int from restix.ticket_listings l where l.event_id = e.id and l.status = 'active' and l.expires_at > now()) as active_listings,
           (select count(*)::int from restix.ticket_listings l where l.event_id = e.id and l.status = 'pending_review') as pending_listings
    from restix.events e
    where (e.college_id = (select restix.my_college_id()) or (select restix.is_platform()))
    order by (coalesce(e.ends_at, e.starts_at) < now()), e.starts_at`);
}

// ---------------------------------------------------------------------------
// Event suggestions from students
// ---------------------------------------------------------------------------

const noContact = (v: string | null) => v === null || !containsContactDetails(v);
const NOPE_MSG = "Keep phone numbers, emails, links and handles out of an event request.";

export const suggestionInput = z.object({
  name: z.string().transform(cleanText).pipe(z.string().min(2, "Name the event.").max(120)).refine(noContact, NOPE_MSG),
  startsAt: z
    .string()
    .optional()
    .transform((v, ctx) => {
      if (!v) { ctx.addIssue({ code: "custom", message: "When is it? Pick the day and time." }); return z.NEVER; }
      const d = fromLocalInput(v);
      if (!d) {
        ctx.addIssue({ code: "custom", message: "Pick the date and time." });
        return z.NEVER;
      }
      if (d.getTime() < Date.now() - 3600_000) {
        ctx.addIssue({ code: "custom", message: "That's already happened. Pick an upcoming date." });
        return z.NEVER;
      }
      return d;
    }),
  venue: z.string().transform(cleanText).pipe(z.string().min(2, "Where is it? A hall, a ground, anything people would recognise.").max(120)).refine(noContact, NOPE_MSG),
  category: z.enum(Object.keys(EVENT_CATEGORIES) as [keyof typeof EVENT_CATEGORIES, ...(keyof typeof EVENT_CATEGORIES)[]], { error: "What kind of event is it? Pick one." }),
  photo: z.preprocess((v) => (v ? Number(v) : null), z.number().int().min(1).max(3).nullable()),
  audience: z.preprocess((v) => v || "college", z.enum(["college", "all", "selected"])),
  audienceCollegeIds: z.array(z.uuid("Choose colleges from the list.")).max(250).default([]),
  details: z.string().transform(cleanText).pipe(z.string().max(1000)).optional().transform((v) => v || null).refine(noContact, NOPE_MSG),
  // What kind of ticket the event has, and its levels (e.g. Normal, Fan pit). Both optional.
  ticketFormat: z.preprocess((v) => v || null, z.enum(FORMATS as [TicketFormat, ...TicketFormat[]]).nullable()),
  ticketTypes: z.array(z.string()).optional().transform((v) => parseLevels(v ?? [])),
}).refine((v) => v.audience !== "selected" || v.audienceCollegeIds.length > 0, { path: ["audienceCollegeIds"], message: "Pick at least one college, or choose another option." });

/** A request write. The form requires a time, a place and a kind; older rows and tests may lack them. */
export type SuggestionWrite = Omit<z.output<typeof suggestionInput>, "startsAt" | "venue" | "category" | "photo" | "audience" | "audienceCollegeIds"> & {
  startsAt: Date | null; venue: string | null; category: keyof typeof EVENT_CATEGORIES | null;
  photo?: number | null; audience?: "college" | "all" | "selected"; audienceCollegeIds?: string[];
};

export async function suggestEvent(viewerId: string, input: SuggestionWrite, cover: Cover | null = null): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!(await allow("report", `suggest:${viewerId}`))) return { ok: false, error: "You've suggested a lot of events today. Moderators will get to them." };
  try {
    const row = await asUser(viewerId, async (tx) => {
      const [s] = await tx<{ id: string }[]>`
      insert into restix.event_suggestions (suggested_by, name, starts_at, happens_on, venue, category, details, ticket_format, ticket_types, photo, audience, audience_college_ids)
      values (${viewerId}, ${input.name}, ${input.startsAt}, ${input.startsAt ? istDate(input.startsAt) : null},
              ${input.venue}, ${input.category}, ${input.details}, ${input.ticketFormat}, ${input.ticketTypes}, ${input.photo ?? null}, ${input.audience ?? "college"}, ${input.audience === "selected" ? input.audienceCollegeIds ?? [] : []}::uuid[])
        returning id`;
      if (cover) await tx`insert into restix.suggestion_covers (suggestion_id, image, width, height, blur) values (${s.id}, ${cover.image}, ${cover.width}, ${cover.height}, ${cover.blur})`;
      return s;
    });
    await alertAdmin("event", row.id, deskMail({
      subject: `Event request: ${input.name}`, tag: "event request", title: input.name, facts: [input.venue ?? "No venue given", input.startsAt ? formatDateTime(input.startsAt) : "No date given"],
      line: "A student wants this up. Check that it's real, then approve it or say no.", button: "Approve or decline", href: "/admin/events",
      event: input.category && input.startsAt ? { id: row.id, name: input.name, category: input.category, photo: input.photo ?? null, cover: cover?.image ?? null, college: null, startsAt: input.startsAt } : undefined,
    }));
    return { ok: true };
  } catch (err) {
    if (pgCode(err) === PG.insufficientPrivilege) return { ok: false, error: "Your account can't suggest events right now." };
    console.error("suggest event failed", err instanceof Error ? err.message : err);
    return { ok: false, error: "That didn't send because of a server error. Try again." };
  }
}

export interface Suggestion {
  id: string;
  name: string;
  startsAt: Date | null;
  venue: string | null;
  category: string | null;
  happensOn: string | null;
  details: string | null;
  ticketFormat: TicketFormat | null;
  ticketTypes: string[];
  status: "open" | "added" | "declined";
  moderatorNote: string | null;
  suggestedByName: string | null;
  createdAt: Date;
  eventSlug: string | null;
  photo: number | null;
  audience: "college" | "all" | "selected";
  audienceCollegeIds: string[];
  audienceColleges: string[];
  collegeId: string;
  college: string;
  hasCover: boolean;
}

const SUGGESTION_EXTRAS = (tx: Tx) => tx`s.photo, s.audience, s.audience_college_ids, s.college_id,
           (select sc.short_name from restix.colleges sc where sc.id = s.college_id) as college,
           coalesce((select array_agg(ac.short_name order by ac.short_name) from restix.colleges ac where ac.id = any(s.audience_college_ids)), '{}') as audience_colleges,
           exists (select 1 from restix.suggestion_covers c where c.suggestion_id = s.id) as has_cover`;

export async function mySuggestions(viewerId: string): Promise<Suggestion[]> {
  return asUser(viewerId, (tx) => tx<Suggestion[]>`
    select s.id, s.name, s.starts_at, s.venue, s.category, to_char(s.happens_on, 'YYYY-MM-DD') as happens_on, s.details, s.ticket_format, s.ticket_types,
           s.status, s.moderator_note, null as suggested_by_name, s.created_at, e.slug as event_slug, ${SUGGESTION_EXTRAS(tx)}
    from restix.event_suggestions s left join restix.events e on e.id = s.event_id
    where s.suggested_by = ${viewerId}
    order by s.created_at desc limit 10`);
}

export async function openSuggestions(modId: string): Promise<Suggestion[]> {
  return asUser(modId, (tx) => tx<Suggestion[]>`
    select s.id, s.name, s.starts_at, s.venue, s.category, to_char(s.happens_on, 'YYYY-MM-DD') as happens_on, s.details, s.ticket_format, s.ticket_types,
           s.status, s.moderator_note, p.display_name as suggested_by_name, s.created_at, null as event_slug, ${SUGGESTION_EXTRAS(tx)}
    from restix.event_suggestions s left join restix.profiles p on p.id = s.suggested_by
    where s.status = 'open' and (s.college_id = (select restix.my_college_id()) or (select restix.is_platform()))
    order by s.created_at limit 50`);
}

export async function decideSuggestion(
  modId: string,
  input: { id: string; status: "added" | "declined"; note: string | null },
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const rows = await asUser(modId, (tx) => tx`
      update restix.event_suggestions
      set status = ${input.status}, moderator_note = ${input.note}, decided_by = ${modId}, decided_at = now()
      where id = ${input.id} and status = 'open' returning id`);
    return rows.length ? { ok: true } : { ok: false, error: "This suggestion was already handled." };
  } catch (err) {
    console.error("decide suggestion failed", err instanceof Error ? err.message : err);
    return { ok: false, error: "That didn't save because of a server error." };
  }
}

/** Whether another event in the moderator's college already uses this slug (for the live hint on the event form). */
export async function slugTaken(modId: string, slug: string, exceptEventId: string | null): Promise<boolean> {
  const rows = await asUser(modId, (tx) => tx`
    select 1 from restix.events where slug = ${slug} and id is distinct from ${exceptEventId}::uuid limit 1`);
  return rows.length > 0;
}

/** The calendar date in India for a moment, as YYYY-MM-DD. */
function istDate(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);
}

export function slugFor(name: string): string {
  const base = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70) || "event";
  return `${base.length < 2 ? "event" : base}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Publishes a student's event request as it stands: the event goes live straight away (resale
 * allowed, no restrictions) with the ticket format and levels the student gave, or a single
 * "General" level when they gave none. The request is marked added and the moderation log
 * records who approved it. Returns the new event's slug.
 */
export async function approveSuggestion(modId: string, id: string, note: string | null): Promise<{ ok: true; slug: string } | { ok: false; error: string }> {
  try {
    const out = await asUser(modId, async (tx) => {
      const [sg] = await tx<{
        collegeId: string; suggestedBy: string | null; name: string; startsAt: Date | null; happensOn: string | null; venue: string | null; category: string | null;
        details: string | null; status: string; ticketFormat: TicketFormat | null; ticketTypes: string[]; photo: number | null; audience: string; audienceCollegeIds: string[];
      }[]>`
        select college_id, suggested_by, name, starts_at, to_char(happens_on, 'YYYY-MM-DD') as happens_on, venue, category, details, status,
               ticket_format, ticket_types, photo, audience, audience_college_ids
        from restix.event_suggestions where id = ${id} for update`;
      if (!sg) return { ok: false as const, error: "Request not found." };
      if (sg.status !== "open") return { ok: false as const, error: "This request was already handled." };
      // No time given: assume 7 pm in India on the day they named.
      const startsAt = sg.startsAt ?? (sg.happensOn ? fromLocalInput(`${sg.happensOn}T19:00`) : null);
      if (!startsAt) return { ok: false as const, error: "This request has no date. Use “Edit first” to add one." };
      if (startsAt.getTime() <= Date.now()) return { ok: false as const, error: "This event's date has passed. Decline it, or use “Edit first” to fix the date." };
      const slug = slugFor(sg.name);
      const [ev] = await tx<{ id: string }[]>`
        insert into restix.events (college_id, slug, name, category, venue, description, starts_at, status, transfer_policy, ticket_format, photo, audience, created_by)
        values (${sg.collegeId}, ${slug}, ${sg.name}, ${sg.category ?? "other"}, ${sg.venue}, ${sg.details}, ${startsAt},
                'scheduled', 'allowed', ${sg.ticketFormat}, ${sg.photo}, ${sg.audience}, ${modId})
        returning id`;
      if (sg.audience === "selected") {
        await tx`insert into restix.event_audience_colleges (event_id, college_id)
                 select ${ev.id}, c.id from restix.colleges c where c.id = any(${sg.audienceCollegeIds}::uuid[]) and c.id <> ${sg.collegeId}`;
      }
      await moveSuggestionCover(tx, id, ev.id, modId);
      const levels = parseLevels(sg.ticketTypes ?? []);
      for (const [i, name] of (levels.length ? levels : [SINGLE_LEVEL]).entries()) {
        await tx`insert into restix.ticket_types (event_id, name, sort_order) values (${ev.id}, ${name}, ${i})`;
      }
      await tx`update restix.event_suggestions
               set status = 'added', event_id = ${ev.id}, moderator_note = ${note}, decided_by = ${modId}, decided_at = now()
               where id = ${id}`;
      await tx`insert into restix.moderation_actions (actor_id, action, reason, event_id, metadata)
               values (${modId}, 'create_event', ${"Approved a student's event request"}, ${ev.id},
                       ${tx.json({ suggestionId: id } as never)})`;
      let mailEvent: MailEvent | null = null;
      if (sg.suggestedBy) {
        const [meta] = await tx<{ college: string | null; cover: Buffer | null }[]>`
          select (select c.short_name from restix.colleges c where c.id = ${sg.collegeId}) as college,
                 (select ec.image from restix.event_covers ec where ec.event_id = ${ev.id}) as cover`;
        mailEvent = {
          id: ev.id,
          name: sg.name,
          category: sg.category ?? "other",
          photo: sg.photo,
          cover: meta?.cover ? Buffer.from(meta.cover) : null,
          college: meta?.college ?? null,
          startsAt,
        };
      }
      return { ok: true as const, slug, eventId: ev.id, suggestedBy: sg.suggestedBy, mailEvent };
    });
    if (out.ok && out.suggestedBy && out.mailEvent) {
      await alertStudent(out.suggestedBy, "event_approved", out.eventId, eventApprovedMail(out.mailEvent, out.slug));
    }
    return out.ok ? { ok: true, slug: out.slug } : out;
  } catch (err) {
    if (pgCode(err) === PG.insufficientPrivilege) return { ok: false, error: "You don't have permission to do that." };
    console.error("approve suggestion failed", err instanceof Error ? err.message : err);
    return { ok: false, error: "That didn't save because of a server error." };
  }
}

/** The picture a student sent becomes the event's cover, and the copy on the request goes. */
async function moveSuggestionCover(tx: Tx, suggestionId: string, eventId: string, modId: string): Promise<void> {
  await tx`insert into restix.event_covers (event_id, image, width, height, blur, updated_by, version)
           select ${eventId}, image, width, height, blur, ${modId}, nextval('restix.event_cover_version_seq')::int
           from restix.suggestion_covers where suggestion_id = ${suggestionId} on conflict (event_id) do nothing`;
  await tx`delete from restix.suggestion_covers where suggestion_id = ${suggestionId}`;
}

/** The picture on a request, for its sender and the moderators (RLS). */
export async function suggestionCover(viewerId: string, id: string): Promise<Buffer | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await asUser(viewerId, (tx) => tx<{ image: Buffer }[]>`select image from restix.suggestion_covers where suggestion_id = ${id}`);
  return row?.image ?? null;
}

/** Marks a request done once a moderator has published it through the full event editor. */
export async function linkSuggestion(modId: string, id: string, eventId: string, keepPicture = true): Promise<void> {
  const linked = await asUser(modId, async (tx) => {
    const [row] = await tx<{ id: string; suggestedBy: string | null }[]>`
      update restix.event_suggestions set status = 'added', event_id = ${eventId}, decided_by = ${modId}, decided_at = now()
      where id = ${id} and status = 'open' returning id, suggested_by`;
    if (!row) return null;
    if (!keepPicture) await tx`delete from restix.suggestion_covers where suggestion_id = ${id}`;
    else await moveSuggestionCover(tx, id, eventId, modId); // unless the moderator set another
    if (!row.suggestedBy) return null;
    const [ev] = await tx<{
      id: string; slug: string; name: string; category: string; photo: number | null;
      startsAt: Date; college: string | null; cover: Buffer | null;
    }[]>`
      select e.id, e.slug, e.name, e.category, e.photo, e.starts_at,
             (select c.short_name from restix.colleges c where c.id = e.college_id) as college,
             (select ec.image from restix.event_covers ec where ec.event_id = e.id) as cover
      from restix.events e where e.id = ${eventId}`;
    if (!ev) return null;
    return {
      suggestedBy: row.suggestedBy,
      slug: ev.slug,
      mailEvent: {
        id: ev.id,
        name: ev.name,
        category: ev.category,
        photo: ev.photo,
        cover: ev.cover ? Buffer.from(ev.cover) : null,
        college: ev.college,
        startsAt: ev.startsAt,
      } satisfies MailEvent,
    };
  });
  if (linked) {
    await alertStudent(linked.suggestedBy, "event_approved", eventId, eventApprovedMail(linked.mailEvent, linked.slug));
  }
}

export async function suggestionById(modId: string, id: string): Promise<Suggestion | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await asUser(modId, (tx) => tx<Suggestion[]>`
    select s.id, s.name, s.starts_at, s.venue, s.category, to_char(s.happens_on, 'YYYY-MM-DD') as happens_on, s.details, s.ticket_format, s.ticket_types,
           s.status, s.moderator_note, null as suggested_by_name, s.created_at, null as event_slug, ${SUGGESTION_EXTRAS(tx)}
    from restix.event_suggestions s where s.id = ${id}`);
  return row ?? null;
}
