import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/ui/link";
import { coverUrl } from "@/server/event-covers";
import { eventPhoto } from "@/lib/event-photos";
import { requireModerator } from "@/server/auth/viewer";
import { allEvents, openSuggestions } from "@/server/event-admin";
import { testEventCount } from "@/server/admin";
import { otherColleges } from "@/server/events";
import { TestEvents } from "./test-events";
import { DecideSuggestion } from "../../events/suggest-form";
import { formatDateTime, formatEventDateTime } from "@/lib/format";
import { FORMAT_LABEL, type TransferPolicy } from "@/lib/listing-rules";
import { FixtureTag, PolicyPill } from "@/components/listing-bits";
import { QueueBar } from "../queue-bar";
import { EmptyState, Notice, PageTitle, Panel, Pill } from "@/components/ui/bits";
import { ButtonLink } from "@/components/ui/button";
import { SearchExpand } from "@/components/ui/search-expand";
import { matchesSearch } from "@/lib/event-search";

export const metadata: Metadata = { title: "Manage events" };

const NO_COLLEGE = "00000000-0000-0000-0000-000000000000";

/** The short way to say it: names when there are few, "everyone except" when few are left out. */
function audienceSays(host: string, picked: string[], every: string[]): string {
  const inIt = new Set([host, ...picked]);
  const out = every.filter((c) => !inIt.has(c));
  if (out.length === 0) return "every college";
  if (out.length <= 3) return `everyone except ${out.join(", ")}`;
  return picked.length > 8 ? `${[...inIt].slice(0, 6).join(", ")} and ${inIt.size - 6} more` : [...inIt].join(", ");
}

export default async function AdminEventsPage({ searchParams }: PageProps<"/admin/events">) {
  const sp = await searchParams;
  const mod = await requireModerator();
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const [colleges, everyEvent, suggestions, testCount] = await Promise.all([otherColleges(mod.id, NO_COLLEGE), allEvents(mod.id), openSuggestions(mod.id), mod.role === "admin" ? testEventCount(mod.id) : 0]);
  const events = everyEvent.filter((e) => matchesSearch(e, q));
  const held = everyEvent.filter((e) => e.transferPolicy === "unknown" && e.status !== "cancelled").length;
  return (
    <>
      <PageTitle
        title="Events"
        sub={held ? `${held} ${held === 1 ? "event is" : "events are"} on hold and hidden from students.` : "Every event here is open for students to buy and sell."}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {(everyEvent.length >= 8 || q) && <SearchExpand action="/admin/events" q={q} label="Search events" placeholder="Search events" />}
            <ButtonLink href="/admin/events/new">Add event</ButtonLink>
          </div>
        }
      />
      <QueueBar modId={mod.id} at="events" />
      {typeof sp.saved === "string" && <Notice tone="success" className="mb-5">Saved “{sp.saved}”.</Notice>}
      {sp.deleted === "1" && <Notice tone="success" className="mb-5">Event deleted, with its listings. It&apos;s recorded in the audit log.</Notice>}
      {suggestions.length > 0 && (
        <Panel className="mb-6">
          <h2 className="px-5 pt-5 pb-1 text-[17px] font-semibold">Event requests from students ({suggestions.length})</h2>
          <p className="px-5 text-[13px] text-muted">Nobody sees these until you approve. Approving notifies the student and puts the event live; “Edit first” opens it in the editor.</p>
          <ul className="mt-2 divide-y divide-rule">
            {suggestions.map((s) => (
              <li key={s.id} className="grid gap-3 px-5 py-4 md:grid-cols-[minmax(0,1fr)_minmax(0,340px)]">
                <div className="flex min-w-0 gap-4">
                <span className="relative aspect-[4/5] w-20 shrink-0 self-start overflow-hidden rounded-[12px] bg-raised sm:w-24">
                  {s.hasCover
                    // eslint-disable-next-line @next/next/no-img-element -- private picture, served per request
                    ? <img src={`/event-cover/request/${s.id}`} alt={`Picture sent for ${s.name}`} className="absolute inset-0 size-full object-cover" />
                    : <Image src={eventPhoto(s.category ?? "other", s.id, s.photo)} alt="" fill sizes="96px" placeholder="blur" className="object-cover" />}
                </span>
                <div className="min-w-0">
                  <p className="font-medium">{s.name}</p>
                  <p className="text-[13px] text-muted">
                    {s.startsAt ? formatDateTime(s.startsAt) : s.happensOn ?? "date not given"}
                    {s.venue ? ` · ${s.venue}` : ""} · from {s.suggestedByName ?? "a deleted account"}
                  </p>
                  <p className="mt-1 text-[13px] text-muted">
                    Tickets: {s.ticketFormat ? FORMAT_LABEL[s.ticketFormat] : "kind not given"} · {s.ticketTypes.length ? s.ticketTypes.join(", ") : "one kind for everyone"}
                  </p>
                  <p className="mt-1 text-[13px] text-muted">
                    Run by {s.college} · who can buy: {s.audience === "all" ? "every college" : s.audience === "selected" ? audienceSays(s.college, s.audienceColleges, colleges.map((c) => c.shortName)) : `only ${s.college}`}
                  </p>
                  {s.details && <p className="mt-1 text-sm whitespace-pre-line">{s.details}</p>}
                </div>
                </div>
                <DecideSuggestion id={s.id} />
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {events.length === 0 && q ? (
        <EmptyState title="no events match">Nothing matches “{q}”.</EmptyState>
      ) : events.length === 0 ? (
        <EmptyState title="no events yet" action={<ButtonLink href="/admin/events/new">Add the first one</ButtonLink>} />
      ) : (
        <Panel className="overflow-hidden">
          <ul className="divide-y divide-rule">
            {events.map((e) => (
              <li key={e.id}>
                <Link href={`/admin/events/${e.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 hover:bg-raised sm:flex-nowrap sm:justify-between">
                  <span aria-hidden className={`relative h-14 w-20 flex-none overflow-hidden rounded-[12px] bg-raised sm:h-16 sm:w-28 ${e.startsAt < new Date() || e.status === "cancelled" ? "opacity-60 grayscale" : ""}`}>
                    {e.coverVersion
                      // eslint-disable-next-line @next/next/no-img-element -- served by our own cover route
                      ? <img src={coverUrl(e.id, e.coverVersion)} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
                      : <Image src={eventPhoto(e.category, e.id, e.photo)} alt="" fill sizes="112px" className="object-cover" />}
                  </span>
                  <div className="min-w-[9.5rem] flex-1">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[16px] leading-snug font-semibold">
                      <span className="[overflow-wrap:anywhere]">{e.name}</span>
                      {e.isFixture && <FixtureTag />}
                    </p>
                    <p className="text-[13px] text-muted">{formatEventDateTime(e.startsAt, e.dateTentative)} · {e.activeListings} live · {e.pendingListings} waiting for review</p>
                  </div>
                  <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:pl-24">
                    {e.status !== "scheduled" && <Pill tone={e.status === "cancelled" ? "negative" : "warning"}>{e.status}</Pill>}
                    <PolicyPill policy={e.transferPolicy as TransferPolicy} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {mod.role === "admin" && <TestEvents count={testCount} />}
    </>
  );
}
