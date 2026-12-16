import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BadgeCheck } from "lucide-react";
import { requireBrowser } from "@/server/auth/viewer";
import { displayStatus, sellerStats, stallOf } from "@/server/listings";
import { CollegeMark } from "@/components/college-mark";
import { SaveButton } from "@/components/save-button";
import { TicketCard } from "@/components/ticket-card";
import { EmptyState, Notice } from "@/components/ui/bits";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Stall", robots: { index: false } };

/**
 * One seller's live tickets, opened from their code. It shows a name only together with tickets the
 * viewer can already see, so a code can't be used to look anybody up.
 */
export default async function StallPage({ params }: PageProps<"/s/[id]">) {
  const { id } = await params;
  const viewer = await requireBrowser(`/s/${id}`);
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) notFound();
  const own = id === viewer.id;
  const tickets = await stallOf(viewer.id, id);
  if (tickets.length === 0) {
    return <EmptyState title={own ? "your stall is empty" : "all gone"} action={<ButtonLink href={own ? "/sell" : "/tickets"}>{own ? "List a ticket" : "See all tickets"}</ButtonLink>}>{own ? "List a ticket and it shows up here." : "Nothing up here right now that you can see. Try the rest of ResTix."}</EmptyState>;
  }
  const stats = await sellerStats(viewer.id, id);
  const name = tickets[0].sellerName, college = tickets[0].sellerCollege ?? viewer.collegeShortName;
  return (
    <>
      {own && <Notice tone="info" className="mb-5">This is what people see when they scan your code.</Notice>}
      <header className="page-head mb-7 flex items-center gap-4 sm:gap-6">
        <span aria-hidden className="grid size-18 flex-none place-items-center rounded-[22px] bg-accent font-display text-[38px] leading-none font-extrabold text-white sm:size-24 sm:text-[52px]">{name.slice(0, 1).toUpperCase()}</span>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[clamp(1.9rem,6vw,3.5rem)] leading-[0.95] font-extrabold tracking-[-0.045em] [overflow-wrap:anywhere]">{name.split(/\s+/)[0]}&apos;s stall</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px] text-muted">
            <span className="inline-flex items-center gap-1.5 text-positive"><BadgeCheck className="size-4" aria-hidden /> college email checked</span>
            <span>{stats.handovers > 0 ? `${stats.handovers} ${stats.handovers === 1 ? "handover" : "handovers"} done` : "new on ResTix"}</span>
          </p>
        </div>
        <CollegeMark shortName={college} className="h-12 sm:h-16" />
      </header>
      <ul className="rise-list grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {tickets.map((l) => (
          <li key={l.id}><TicketCard listing={{ ...l, college: l.eventHostCollege ?? viewer.collegeShortName }} status={displayStatus(l)} href={`/listings/${l.id}`} save={own ? undefined : <SaveButton listingId={l.id} saved={Boolean(l.saved)} />} /></li>
        ))}
      </ul>
    </>
  );
}
