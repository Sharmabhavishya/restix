import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { requireBrowser } from "@/server/auth/viewer";
import { inbox, markRepliesSeen, type InquiryRow, type InquiryStatus } from "@/server/inquiries";
import { STATUS_LABEL, unitPrice } from "@/lib/listing-rules";
import { privateProfile } from "@/server/profile";
import { FORMAT_LABEL, type TicketFormat } from "@/lib/listing-rules";
import { formatDate, relativeTime } from "@/lib/format";
import { formatPaise } from "@/lib/money";
import { bandStyle } from "@/lib/tint";
import { Bargain, OutcomeForm, RespondForm, SharedContact, SmallAction, WhatsAppSeller, type OfferView } from "./inquiry-panels";
import { offersFor } from "@/server/offers";
import { buyerOpener, sellerOpener, waLink } from "@/lib/whatsapp";
import { env } from "@/server/env";
import { EmptyState, PageTitle, Panel, Pill, type Tone } from "@/components/ui/bits";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Inquiries" };

const STATUS: Record<InquiryStatus, [string, Tone]> = {
  pending: ["Waiting", "warning"],
  accepted: ["Contact shared", "positive"],
  declined: ["Declined", "neutral"],
  withdrawn: ["Withdrawn", "neutral"],
  closed: ["Closed", "neutral"],
};

const OUTCOME_LABEL = { completed: "handed over", not_completed: "didn't happen", disputed: "disputed" } as const;

/**
 * Nothing left to do here: closed one way or another, or both people recorded how the handover
 * went. With only one side recorded it stays open, so the person who just tapped still sees it.
 */
function isFinished(r: InquiryRow): boolean {
  if (r.status === "pending") return false;
  if (r.status === "accepted") return Boolean(r.myOutcome && r.theirOutcome);
  // Closed after the seller said yes: it still asks "How did it go?" until you answer.
  const sellerSaidYes = Boolean(r.sellerWhatsapp || r.sellerContactShared);
  if (r.status === "closed" && sellerSaidYes && !r.myOutcome) return false;
  return true;
}

/** One-line state for a folded, finished conversation. */
function doneLabel(r: InquiryRow): string {
  return r.myOutcome ? OUTCOME_LABEL[r.myOutcome] : STATUS[r.status][0].toLowerCase();
}

export default async function InquiriesPage({ searchParams }: PageProps<"/inquiries">) {
  const sp = await searchParams;
  const viewer = await requireBrowser("/inquiries");
  const [rows, priv] = await Promise.all([inbox(viewer.id), privateProfile(viewer.id)]);
  const received = rows.filter((r) => r.role === "seller");
  const sent = rows.filter((r) => r.role === "buyer");
  const waiting = received.filter((r) => r.status === "pending").length;
  const newReplies = sent.filter((r) => r.respondedAt && (r.status === "accepted" || r.status === "declined") && !r.buyerSeenAt).length;
  const tab = sp.tab === "sent" ? "sent" : sp.tab === "received" ? "received" : waiting > 0 || (sent.length === 0 && newReplies === 0) ? "received" : "sent";
  const list = tab === "received" ? received : sent;
  // Opening "You asked" counts the seller replies there as seen (clears the nav badge).
  const unseen = sent.filter((r) => r.respondedAt && (r.status === "accepted" || r.status === "declined") && !r.buyerSeenAt).length;
  if (tab === "sent" && unseen > 0) await markRepliesSeen(viewer.id);
  const offers = await offersFor(viewer.id, list.map((r) => r.id));

  return (
    <>
      <PageTitle
        title="Inquiries"
        sub={waiting ? `${waiting} ${waiting === 1 ? "buyer is" : "buyers are"} waiting on you. A quick yes or no helps.` : "requests about your listings, and the ones you've sent."}
      />
      <div role="tablist" aria-label="Inquiries" className="mb-5 flex gap-1 border-b border-border">
        {([["received", `For your listings (${received.length})`], ["sent", `You asked (${sent.length})${unseen && tab !== "sent" ? ` · ${unseen} new` : ""}`]] as const).map(([key, label]) => (
          <Link
            key={key}
            role="tab"
            aria-selected={tab === key}
            href={`/inquiries?tab=${key}`}
            className={`-mb-px border-b-2 px-3 py-2.5 text-sm transition-colors ${tab === key ? "border-accent font-medium text-ink" : "border-transparent text-muted hover:text-ink"}`}
          >
            {label}
          </Link>
        ))}
      </div>

      {list.length === 0 ? (
        tab === "received" ? (
          <EmptyState title="no one's asked yet" action={<ButtonLink href="/sell" variant="secondary">List a ticket</ButtonLink>}>
            When someone asks about one of your listings, it shows up here.
          </EmptyState>
        ) : (
          <EmptyState title="you haven't asked about anything yet" action={<ButtonLink href="/tickets" variant="secondary">Find tickets</ButtonLink>} />
        )
      ) : (
        <div role="tabpanel" className="flex flex-col gap-6">
          {(() => {
            const card = (r: InquiryRow) => (
              <InquiryCard
                row={r}
                hasWhatsapp={Boolean(priv?.whatsappNumber)}
                viewerName={viewer.displayName}
                offers={(offers.get(r.id) ?? []).map((o) => ({ id: o.id, amountPaise: o.amountPaise, status: o.status, mine: o.fromUser === viewer.id }))}
              />
            );
            const open = list.filter((r) => !isFinished(r));
            const done = list.filter(isFinished);
            return (
              <>
                {open.length > 0 && (
                  <ul className="rise-list flex flex-col gap-3">
                    {open.map((r) => <li key={r.id}>{card(r)}</li>)}
                  </ul>
                )}
                {done.length > 0 && (
                  <section aria-labelledby="done-heading" className="flex flex-col gap-2">
                    <h2 id="done-heading" className="text-[13px] font-medium text-muted">Done · {done.length}</h2>
                    {/* Finished conversations fold into one line each; tap to see the whole thing. */}
                    <ul className="flex flex-col gap-2">
                      {done.map((r) => (
                        <li key={r.id}>
                          <details className="group rounded-[var(--radius-card)] border border-border bg-surface open:border-control">
                            <summary
                              style={bandStyle(r.eventId) as React.CSSProperties}
                              className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-2.5 [&::-webkit-details-marker]:hidden"
                            >
                              <span aria-hidden className="size-2.5 flex-none rounded-full bg-[var(--band-ink)]" />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[14px] font-semibold">{r.eventName}</span>
                                <span className="block truncate text-[12px] text-muted">
                                  {r.role === "seller" ? r.counterpartName : `from ${r.counterpartName}`} · {doneLabel(r)}
                                </span>
                              </span>
                              {r.agreedPricePaise !== null && <span className="num flex-none text-[13px] font-semibold">{formatPaise(r.agreedPricePaise)}</span>}
                              <ChevronDown className="size-4 flex-none text-muted transition-transform duration-300 group-open:rotate-180" aria-hidden />
                            </summary>
                            <div className="border-t border-border p-2">{card(r)}</div>
                          </details>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </>
            );
          })()}
        </div>
      )}
    </>
  );
}

function InquiryCard({ row: r, hasWhatsapp, viewerName, offers }: { row: InquiryRow; hasWhatsapp: boolean; viewerName: string; offers: OfferView[] }) {
  // A recorded outcome (from either side) ends the bargaining: the deal already happened or didn't.
  const live = (r.status === "pending" || r.status === "accepted") && !r.myOutcome && !r.theirOutcome;
  // Buyers open bargaining only on "open to offers" listings, unless the seller already made an offer.
  // Offers need a live listing (the database refuses them on a paused one), so don't offer the buttons then.
  const canOffer = live && r.listingStatus === "active" && r.agreedPricePaise === null && (r.role === "seller" || r.priceNegotiable || offers.some((o) => !o.mine));
  // After a yes, each side gets one tap into WhatsApp with the first message written for them.
  const deal = {
    buyerName: r.role === "buyer" ? viewerName : r.counterpartName,
    sellerName: r.role === "seller" ? viewerName : r.counterpartName,
    eventName: r.eventName,
    ticketTypeName: r.ticketTypeName,
    quantity: r.quantityRequested,
    // Mid-bargain there's no settled price yet, so the opener leaves it to the chat.
    unitPricePaise: r.agreedPricePaise ?? (offers.some((o) => o.status === "open") ? null : unitPrice(r, r.quantityRequested)),
    format: r.format as TicketFormat,
    site: new URL(env().APP_URL).host,
  };
  const accepted = r.status === "accepted";
  const theirNumber = r.role === "buyer" ? r.sellerWhatsapp : r.buyerWhatsapp;
  const chat = accepted && theirNumber ? (r.role === "buyer" ? buyerOpener(deal) : sellerOpener(deal)) : null;
  const chatHref = chat ? waLink(theirNumber, chat) : null;
  const theirFirst = r.counterpartName.split(/\s+/)[0];
  const [baseLabel, tone] = STATUS[r.status];
  // A price both sides agreed on, but the seller hasn't said yes to the request yet: say who's next.
  const label = r.status === "pending" && r.agreedPricePaise !== null
    ? r.role === "buyer" ? `Price agreed · waiting for ${r.counterpartName.split(/\s+/)[0]}` : "Price agreed · your move"
    : baseLabel;
  const style = bandStyle(r.eventId) as React.CSSProperties;
  const sellerSaidYes = Boolean(r.sellerWhatsapp || r.sellerContactShared);
  const showOutcome = (r.status === "accepted" || r.status === "closed") && sellerSaidYes && !r.myOutcome;
  const shownOffers = live ? offers : offers.map((o) => (o.status === "open" ? { ...o, status: "withdrawn" as const } : o));
  return (
    <Panel as="article" className="overflow-hidden">
      <div style={style} className="flex flex-wrap items-center justify-between gap-3 bg-[var(--band)] px-5 py-3">
        <Link href={`/listings/${r.listingId}`} className="min-w-0 hover:underline">
          <span className="font-semibold">{r.eventName}</span>
          <span className="text-[13px] text-[var(--band-ink)]">
            {" "}· {r.ticketTypeName} · {FORMAT_LABEL[r.format as TicketFormat]} ·{" "}
            {r.agreedPricePaise !== null
              ? `${formatPaise(r.agreedPricePaise)} each (agreed)`
              : `${formatPaise(unitPrice(r, r.quantityRequested))}${unitPrice(r, r.quantityRequested) < r.askingPricePaise ? " each (multi-ticket deal)" : ""}`}{" "}
            · {formatDate(r.eventStartsAt)}
          </span>
        </Link>
        <div className="flex flex-wrap gap-2">
          {r.listingStatus !== "active" && r.listingStatus !== "paused" && (
            <Pill tone="neutral">Listing {STATUS_LABEL[r.listingStatus].toLowerCase()}</Pill>
          )}
          <Pill tone={tone}>{label}</Pill>
        </div>
      </div>
      <div className="flex flex-col gap-4 px-5 py-4">
        <div>
          <p className="text-[13px] text-muted">
            {r.role === "seller" ? `${r.counterpartName} asked for ${r.quantityRequested}` : `You asked ${r.counterpartName} for ${r.quantityRequested}`} · {relativeTime(r.createdAt)}
          </p>
          <p className="mt-1.5 text-[15px] leading-relaxed whitespace-pre-line">{r.message}</p>
        </div>

        <Bargain
          inquiryId={r.id}
          offers={shownOffers}
          otherName={r.counterpartName.split(/\s+/)[0]}
          agreedPricePaise={r.agreedPricePaise}
          canOffer={canOffer}
          // The price per ticket for this request (the multi-ticket deal price when it qualifies): offers,
          // "Meet halfway" and the chips can't go above it, and neither can the database.
          askingPricePaise={unitPrice(r, r.quantityRequested)}
          role={r.role}
          oneTapTake={r.role === "seller" && r.status === "pending" && hasWhatsapp}
        />

        {r.role === "seller" && r.status === "pending" && (
          <RespondForm
            inquiryId={r.id}
            hasWhatsapp={hasWhatsapp}
            theirOfferPaise={offers.find((o) => o.status === "open" && !o.mine)?.amountPaise ?? null}
            theirOfferId={offers.find((o) => o.status === "open" && !o.mine)?.id ?? null}
            // The server refuses a yes on an ended or closed listing; offer only Decline then.
            canAccept={r.listingStatus === "active" || r.listingStatus === "paused"}
            agreedPricePaise={r.agreedPricePaise}
            buyerName={r.counterpartName.split(/\s+/)[0]}
          />
        )}

        {accepted && (
          <div className="flex flex-col gap-3 rounded-[12px] bg-positive-soft/60 p-4">
            <p className="text-sm font-semibold text-positive-ink">{r.role === "buyer" ? "They said yes. Close the deal" : "You said yes. Close the deal"}</p>
            {chatHref && chat ? (
              <WhatsAppSeller href={chatHref} preview={chat} name={theirFirst} />
            ) : (
              <p className="text-[13px] text-muted">
                {r.role === "seller"
                  ? `${theirFirst} didn't share a WhatsApp number, so they'll message you using what you shared.`
                  : r.sellerContactShared ? "The seller left a note on how to reach them below." : "The seller hasn't shared a WhatsApp number."}
              </p>
            )}
            {r.role === "seller" && r.sellerWhatsapp && <p className="text-[13px] text-positive-ink">{theirFirst} can see your WhatsApp number now. Nobody else can.</p>}
            {r.sellerContactShared && <SharedContact text={r.sellerContactShared} />}
            {r.role === "buyer" && (
              <p className="text-[13px] text-muted">Meet somewhere public, or get it sent first. Check the ticket before you pay. ResTix can&apos;t recover money sent in advance.</p>
            )}
          </div>
        )}

        {showOutcome && <OutcomeForm inquiryId={r.id} />}
        {r.role === "seller" && r.myOutcome === "completed" && r.listingStatus === "active" && (
          <p className="rounded-[10px] bg-raised px-3 py-2.5 text-[13px]">
            Handed over. Your listing now shows {r.listingQuantity} {r.listingQuantity === 1 ? "ticket" : "tickets"} left, so it stays live.{" "}
            <Link href={`/listings/${r.listingId}#manage`} className="font-medium text-accent-strong underline">Manage it</Link> if they&apos;re gone too.
          </p>
        )}
        {r.myOutcome && (
          <p className="text-[13px] text-muted">
            You marked this {OUTCOME_LABEL[r.myOutcome]}
            {r.theirOutcome ? `; they marked it ${OUTCOME_LABEL[r.theirOutcome]}` : ""}.
            {r.myOutcome === "disputed" && (
              <> If you haven&apos;t yet, <Link href={`/listings/${r.listingId}`} className="underline">report it</Link> so a moderator can look.</>
            )}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {r.role === "buyer" && live && <SmallAction inquiryId={r.id} kind="withdraw" />}
          {r.role === "seller" && r.status === "accepted" && <SmallAction inquiryId={r.id} kind="close" />}
        </div>
      </div>
    </Panel>
  );
}
