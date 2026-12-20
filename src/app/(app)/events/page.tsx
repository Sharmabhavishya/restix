import type { Metadata } from "next";
import { Handoff } from "@/components/handoff";
import { requireBrowser } from "@/server/auth/viewer";
import { listUpcomingEvents, otherColleges } from "@/server/events";
import { mySuggestions } from "@/server/event-admin";
import { SuggestForm } from "./suggest-form";
import { EventBoard } from "./event-board";
import Link from "@/components/ui/link";
import { EmptyState, Notice, PageTitle, Panel, Pill } from "@/components/ui/bits";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Events" };


export default async function EventsPage({ searchParams }: PageProps<"/events">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const suggestOpen = sp.suggest === "1";
  const viewer = await requireBrowser("/events");
  const [all, suggestions, colleges] = await Promise.all([listUpcomingEvents(viewer.id), mySuggestions(viewer.id), otherColleges(viewer.id)]);
  // Cancelled events sink to the end (still dated in order), so the list opens on something alive.
  const events = [...all].sort((a, b) => Number(a.status === "cancelled") - Number(b.status === "cancelled"));
  // Events you said you wanted tickets for that now have some: the alert, in the app.
  const nowUp = all.filter((e) => e.iWant && e.availableTickets > 0);

  return (
    <Handoff><div>
      <PageTitle
        title="Events"
        wideActions
        sub={`${all.length} ${all.length === 1 ? "fest" : "fests & nights"} coming up. Tap any poster for tickets and passes.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {viewer.role ? <ButtonLink href="/admin/events/new" variant="dark">Add event</ButtonLink> : <ButtonLink href="#suggest" variant="secondary">Add an event</ButtonLink>}
          </div>
        }
      />
      {nowUp.length > 0 && !q && (
        <Notice tone="success" title="Tickets are up for events you wanted" className="mb-5">
          {nowUp.map((e, i) => (
            <span key={e.id}>
              {i > 0 && " · "}
              <Link href={`/events/${e.slug}`} className="font-medium underline">{e.name}</Link> ({e.availableTickets})
            </span>
          ))}
        </Notice>
      )}
      {all.length === 0 ? (
        <EmptyState title="no upcoming events yet">Moderators add events as they&apos;re announced. Check back soon.</EmptyState>
      ) : (
        <EventBoard
          start={suggestOpen ? "" : q}
          events={events.map((e) => ({
            id: e.id, slug: e.slug, name: e.name, category: e.category, college: e.hostCollege ?? viewer.collegeShortName, venue: e.venue, startsAt: e.startsAt, endsAt: e.endsAt, dateTentative: e.dateTentative, status: e.status, isFixture: e.isFixture,
            tickets: e.availableTickets, listings: e.availableListings, fromPaise: e.lowestPricePaise, photo: e.photo ?? null, cover: e.coverVersion, wants: e.wantCount ?? 0, iWant: Boolean(e.iWant),
          }))}
        />
      )}
      <section id="suggest" aria-labelledby="suggest-heading" className="mt-14 scroll-mt-16">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
          <div>
            <h2 id="suggest-heading" className="font-display text-[clamp(2rem,5vw,3rem)] leading-[0.95] font-extrabold tracking-[-0.04em]">event missing?</h2>
            <p className="mt-2 max-w-md text-[16px] text-muted">Add it in a minute. An admin checks it&apos;s real, then it goes up.</p>
          </div>
        </div>
        {suggestions.length > 0 && (
          <ul aria-label="Events you asked for" className="mb-5 flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <li key={s.id} className="flex items-center gap-2.5 rounded-full border border-border bg-surface py-1.5 pr-1.5 pl-4 text-[14px]">
                <span className="max-w-[14rem] truncate font-semibold" title={s.moderatorNote ?? undefined}>{s.name}</span>
                <Pill tone={s.status === "added" ? "positive" : s.status === "declined" ? "neutral" : "warning"}>
                  {s.status === "open" ? "Waiting" : s.status === "added" ? "It's up" : "Declined"}
                </Pill>
                {s.status === "added" && s.eventSlug && (
                  <Link href={`/sell?event=${s.eventSlug}`} className="pr-2 text-[13px] font-semibold text-accent-strong underline-offset-4 hover:underline">
                    Sell now
                  </Link>
                )}
                {s.moderatorNote && s.status !== "added" && <span className="pr-2 text-muted">{s.moderatorNote}</span>}
              </li>
            ))}
          </ul>
        )}
        <Panel className="rounded-[26px]! p-4 sm:p-7">
          {viewer.role ? (
            <div className="flex flex-col items-start gap-3">
              <p className="text-[15px] text-muted">You&apos;re an admin, so you can put events up straight away.</p>
              <ButtonLink href="/admin/events/new" variant="dark">Add an event</ButtonLink>
            </div>
          ) : viewer.access === "ok" ? (
            <SuggestForm
              key={suggestOpen ? `suggest-${q}` : "default"}
              ownCollege={viewer.collegeShortName}
              colleges={colleges}
              initialName={suggestOpen ? q : ""}
              autoOpen={suggestOpen}
            />
          ) : <p className="text-sm text-muted">Your account can&apos;t add events right now.</p>}
        </Panel>
      </section>
    </div></Handoff>
  );
}
