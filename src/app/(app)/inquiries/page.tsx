import type { Metadata } from "next";
import { after } from "next/server";
import Image from "next/image";
import Link from "@/components/ui/link";
import type { CSSProperties, ReactNode } from "react";
import { ArrowUpRight, Check } from "lucide-react";
import { Handoff } from "@/components/handoff";
import { coverUrl } from "@/server/event-covers";
import { eventPhoto, photosFor } from "@/lib/event-photos";
import { requireBrowser } from "@/server/auth/viewer";
import { buyerHandovers, inbox, markRepliesSeen, type InquiryRow } from "@/server/inquiries";
import { FORMAT_LABEL, STATUS_LABEL, unitPrice, type TicketFormat } from "@/lib/listing-rules";
import { privateProfile } from "@/server/profile";
import { countdown, formatDate, formatEventDateTime, formatTime } from "@/lib/format";
import { formatPaise } from "@/lib/money";
import { bandStyle } from "@/lib/tint";
import { asUser } from "@/server/db";
import type { TransferPolicy } from "@/lib/listing-rules";
import { CloseAction, Dock, OutcomeForm, SharedContact, WhatsAppButton, type OfferView } from "./inquiry-panels";
import { Desk, type DeskRow } from "./desk";
import { offersFor, type Offer } from "@/server/offers";
import { buyerOpener, sellerOpener, waLink } from "@/lib/whatsapp";
import { env } from "@/server/env";

export const metadata: Metadata = { title: "Inquiries" };

const OUTCOME_LABEL = { completed: "handed over", not_completed: "didn't happen", disputed: "disputed" } as const;

/** The event was more than a day ago, so there is nothing left to arrange. */
function isOver(r: InquiryRow): boolean {
  return r.eventStartsAt.getTime() < Date.now() - 24 * 3600_000;
}

const saidYes = (r: InquiryRow) => Boolean(r.sellerWhatsapp || r.sellerContactShared);

/**
 * Nothing left to do here: closed one way or another, or both people recorded how the handover
 * went. With only one side recorded it stays open, so the person who just tapped still sees it.
 */
function isFinished(r: InquiryRow): boolean {
  if (r.status === "pending") return isOver(r);
  if (r.status === "accepted") return Boolean(r.myOutcome && (r.theirOutcome || isOver(r)));
  // Closed after the seller said yes: it still asks how it went until you answer.
  return !(r.status === "closed" && saidYes(r) && !r.myOutcome);
}

/** The viewer has something to do: answer a request or an offer, set up a handover, or say how it went. */
function isYourMove(r: InquiryRow, open: Offer | undefined, me: string): boolean {
  if (r.status !== "pending") return !r.myOutcome;
  return r.role === "seller" ? open?.fromUser !== me : Boolean(open && open.fromUser !== me);
}

/** The state of a conversation in a few words, from where the viewer sits. */
function says(r: InquiryRow, open: Offer | undefined, me: string): string {
  const over = isOver(r);
  if (r.myOutcome) return r.myOutcome === "completed" ? "Handed over" : r.myOutcome === "disputed" ? "Disputed" : "Didn't happen";
  if (r.status === "declined") return r.role === "seller" ? "You passed" : "They passed";
  if (r.status === "withdrawn") return "Withdrawn";
  if (r.status === "pending" && over) return "Event over, no reply";
  if (r.status !== "pending") return over ? "How did it go?" : r.role === "seller" ? "You said yes. Meet up" : "It's a yes. Meet up";
  if (open) return open.fromUser === me ? `You offered ${formatPaise(open.amountPaise)}` : `Offers ${formatPaise(open.amountPaise)}`;
  if (r.agreedPricePaise !== null) return r.role === "seller" ? `Agreed at ${formatPaise(r.agreedPricePaise)}. Say yes` : `Agreed at ${formatPaise(r.agreedPricePaise)}`;
  return r.role === "seller" ? `Wants ${r.quantityRequested} ${r.quantityRequested === 1 ? "ticket" : "tickets"}` : "Waiting for a yes";
}

/** "6m", "2h", "3d": short enough to sit at the end of a line. */
function ago(d: Date): string {
  const m = Math.max(0, Math.floor((Date.now() - d.getTime()) / 60_000));
  return m < 1 ? "now" : m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h` : `${Math.floor(m / 1440)}d`;
}

export default async function InquiriesPage({ searchParams }: PageProps<"/inquiries">) {
  const sp = await searchParams;
  const viewer = await requireBrowser("/inquiries");
  const [rows, priv] = await Promise.all([inbox(viewer.id), privateProfile(viewer.id)]);
  const [offers, handovers, listingMeta] = await Promise.all([
    offersFor(viewer.id, rows.map((r) => r.id)),
    buyerHandovers(viewer.id, rows.filter((r) => r.role === "seller").map((r) => r.counterpartId)),
    rows.length
      ? asUser(viewer.id, (tx) => tx<{ id: string; faceValuePaise: number | null; transferPolicy: TransferPolicy }[]>`
          select i.id, t.face_value_paise, e.transfer_policy
          from restix.inquiries i
          join restix.ticket_listings l on l.id = i.listing_id
          join restix.events e on e.id = l.event_id
          join restix.ticket_types t on t.id = l.ticket_type_id
          where i.id = any(${rows.map((r) => r.id)}::uuid[])`).then((list) => new Map(list.map((m) => [m.id, m])))
      : Promise.resolve(new Map<string, { id: string; faceValuePaise: number | null; transferPolicy: TransferPolicy }>()),
  ]);
  // Answers show in the list as soon as the page is open, so they count as seen (clears the badge).
  // Links that ask for the selling side only leave them unseen.
  const fresh = new Set(rows.filter((r) => r.role === "buyer" && r.respondedAt && (r.status === "accepted" || r.status === "declined") && !r.buyerSeenAt).map((r) => r.id));
  if (fresh.size > 0 && sp.tab !== "received") {
    try { after(() => markRepliesSeen(viewer.id)); } catch { await markRepliesSeen(viewer.id); }
  }

  const desk: DeskRow[] = rows.map((r) => {
    const mine = offers.get(r.id) ?? [];
    const open = isOver(r) ? undefined : mine.find((o) => o.status === "open");
    const done = isFinished(r);
    const yours = !done && isYourMove(r, open, viewer.id);
    const line = says(r, open, viewer.id);
    const meta = listingMeta.get(r.id);
    return {
      id: r.id,
      side: r.role === "seller" ? "selling" : "buying",
      group: done ? "done" : yours ? "you" : "them",
      who: r.counterpartName,
      faceValuePaise: meta?.faceValuePaise ?? null,
      transferPolicy: meta?.transferPolicy ?? "allowed",
      label: `${r.counterpartName}, ${r.eventName}: ${line}${fresh.has(r.id) ? ", new" : ""}`,
      face: <Face row={r} line={line} tone={done ? "quiet" : yours ? "hot" : "calm"} isNew={fresh.has(r.id)} />,
      pane: (
        <Deal
          row={r}
          offers={mine}
          me={viewer.id}
          myName={viewer.displayName}
          hasWhatsapp={Boolean(priv?.whatsappNumber)}
          handovers={r.role === "seller" ? handovers.get(r.counterpartId) ?? 0 : null}
          faceValuePaise={meta?.faceValuePaise ?? null}
          transferPolicy={meta?.transferPolicy ?? "allowed"}
        />
      ),
    };
  });
  const waiting = desk.filter((d) => d.group === "you").length;

  return (
    <Handoff><div>
      <header className="page-head mb-5 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 className="font-display text-[30px] leading-[1.05] font-extrabold tracking-[-0.035em] sm:text-[44px] sm:leading-[1]">Inquiries</h1>
        <p className="text-[15px] text-muted">{rows.length === 0 ? "every deal you start ends up here." : waiting ? `${waiting} ${waiting === 1 ? "needs" : "need"} you.` : "all caught up."}</p>
      </header>
      {desk.length === 0 ? <Doors /> : <Desk rows={desk} start={sp.tab === "received" ? "selling" : sp.tab === "sent" ? "buying" : "all"} />}
    </div></Handoff>
  );
}

/** Nothing here yet: the two ways a deal starts. */
function Doors() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
      {([["/tickets", "find a ticket", "Ask in one tap. The seller sees your name, never your number.", photosFor("concert")[1]], ["/sell", "sell a spare", "Set a price, then say yes to whoever you like.", photosFor("fest")[0]]] as const).map(([href, title, text, photo]) => (
        <Link key={href} href={href} className="group relative isolate flex aspect-[4/3] flex-col justify-end overflow-hidden rounded-[28px] p-6 text-white sm:aspect-[5/4] sm:p-8">
          <Image src={photo} alt="" fill placeholder="blur" sizes="(min-width: 640px) 50vw, 100vw" className="-z-20 object-cover transition-transform duration-[1200ms] ease-[var(--ease-glide)] motion-safe:group-hover:scale-[1.04]" />
          <span aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgb(0_0_0/0.88),rgb(0_0_0/0.35)_55%,rgb(0_0_0/0.1))]" />
          <span className="font-display text-[clamp(2rem,4.5vw,3.25rem)] leading-[0.95] font-extrabold tracking-[-0.04em]">{title}</span>
          <span className="mt-2 max-w-[30ch] text-[15px] text-white/85">{text}</span>
        </Link>
      ))}
    </div>
  );
}

function Photo({ row: r, sizes }: { row: InquiryRow; sizes: string }) {
  return r.eventCoverVersion
    // eslint-disable-next-line @next/next/no-img-element -- served by our own cover route
    ? <img src={coverUrl(r.eventId, r.eventCoverVersion)} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
    : <Image src={eventPhoto(r.eventCategory, r.eventId, r.eventPhoto)} alt="" fill sizes={sizes} placeholder="blur" className="object-cover" />;
}

/** A person as their initial on their own steady colour. */
function Avatar({ id, name, className }: { id: string; name: string; className: string }) {
  return <span aria-hidden style={bandStyle(id) as CSSProperties} className={`grid flex-none place-items-center rounded-full bg-[var(--band-strong)] font-bold text-[var(--band-ink)] ${className}`}>{name.slice(0, 1).toUpperCase()}</span>;
}

/** One line of the list: the night, the person, and what's happening. */
function Face({ row: r, line, tone, isNew }: { row: InquiryRow; line: string; tone: "hot" | "calm" | "quiet"; isNew: boolean }) {
  const quiet = tone === "quiet";
  return (
    <span className="flex items-center gap-3.5">
      <span aria-hidden className="relative size-14 flex-none">
        <span className={`absolute inset-0 overflow-hidden rounded-[16px] bg-raised ${quiet ? "opacity-60" : ""}`}><Photo row={r} sizes="56px" /></span>
        <Avatar id={r.counterpartId} name={r.counterpartName} className="absolute -right-1.5 -bottom-1.5 size-7 text-[12px] ring-[3px] ring-ground" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className={`truncate text-[15.5px] font-semibold ${quiet ? "text-muted" : ""}`}>{r.counterpartName}</span>
          <span className="num flex-none text-[12px] text-muted">{ago(r.respondedAt ?? r.createdAt)}</span>
        </span>
        <span className={`block truncate text-[14px] ${tone === "hot" ? "font-semibold text-accent-strong" : "text-ink-soft"} ${quiet ? "text-muted!" : ""}`}>{line}</span>
        <span className="block truncate text-[12.5px] text-muted">{r.eventName} · {r.ticketTypeName}</span>
      </span>
      {isNew && <span aria-hidden className="size-2.5 flex-none rounded-full bg-accent" />}
    </span>
  );
}

const STEPS = ["Asked", "Said yes", "Handed over"];

/** One open deal: the night across the top, the conversation, and the next step always in reach at the bottom. */
function Deal({ row: r, offers: all, me, myName, hasWhatsapp, handovers, faceValuePaise, transferPolicy }: {
  row: InquiryRow; offers: Offer[]; me: string; myName: string; hasWhatsapp: boolean; handovers: number | null;
  faceValuePaise: number | null; transferPolicy: TransferPolicy;
}) {
  const over = isOver(r);
  const accepted = r.status === "accepted";
  // A recorded outcome (from either side) ends the bargaining: the deal already happened or didn't.
  const live = !over && (r.status === "pending" || accepted) && !r.myOutcome && !r.theirOutcome;
  const each = unitPrice(r, r.quantityRequested);
  const first = r.counterpartName.split(/\s+/)[0];
  const views: OfferView[] = all.map((o) => ({ id: o.id, amountPaise: o.amountPaise, status: o.status === "open" && !live ? "withdrawn" : o.status, mine: o.fromUser === me }));
  // Buyers open bargaining only on "open to offers" listings, unless the seller already made an offer.
  // Offers need a live listing (the database refuses them on a paused one), so don't offer the buttons then.
  const canOffer = live && r.listingStatus === "active" && r.agreedPricePaise === null && (r.role === "seller" || r.priceNegotiable || views.some((o) => !o.mine));
  const showOutcome = (accepted || r.status === "closed") && saidYes(r) && !r.myOutcome;
  // After a yes, each side gets one tap into WhatsApp with the first message written for them.
  const deal = {
    buyerName: r.role === "buyer" ? myName : r.counterpartName, sellerName: r.role === "seller" ? myName : r.counterpartName,
    eventName: r.eventName, ticketTypeName: r.ticketTypeName, quantity: r.quantityRequested,
    // Mid-bargain there's no settled price yet, so the opener leaves it to the chat.
    unitPricePaise: r.agreedPricePaise ?? (all.some((o) => o.status === "open") ? null : each),
    format: r.format as TicketFormat, site: new URL(env().APP_URL).host,
  };
  const chat = accepted ? (r.role === "buyer" ? buyerOpener(deal) : sellerOpener(deal)) : null;
  const counterpartWhatsapp = r.role === "buyer" ? r.sellerWhatsapp : r.buyerWhatsapp;
  const href = chat ? waLink(counterpartWhatsapp, chat) : null;
  const at = r.myOutcome === "completed" ? 3 : accepted || saidYes(r) ? 2 : 1;
  const stopped = r.status === "declined" || r.status === "withdrawn" || r.myOutcome === "not_completed" || r.myOutcome === "disputed";
  const price = r.agreedPricePaise ?? each;

  return (
    <article aria-label={`${r.counterpartName}, ${r.eventName}`} className="flex min-h-0 flex-1 flex-col">
      <div style={bandStyle(r.eventId) as CSSProperties} className="deal-top">
        <span aria-hidden className="deal-photo"><Photo row={r} sizes="(min-width: 1024px) 760px, 100vw" /></span>
        <Link href={`/listings/${r.listingId}`} className="group relative min-w-0 flex-1">
          <span className="block text-[13px] font-semibold text-[var(--band-ink)]">{r.eventDateTentative ? formatEventDateTime(r.eventStartsAt, true) : `${formatDate(r.eventStartsAt)}, ${formatTime(r.eventStartsAt)}${over ? "" : ` · ${countdown(r.eventStartsAt)}`}`}</span>
          <span className="mt-1 block font-display text-[clamp(1.6rem,3.4vw,2.6rem)] leading-[0.98] font-extrabold tracking-[-0.04em] [overflow-wrap:anywhere]">{r.eventName} <ArrowUpRight className="inline size-5 align-baseline opacity-60 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden /></span>
          <span className="mt-1.5 block text-[13.5px] text-[var(--band-ink)]">{r.ticketTypeName} · {FORMAT_LABEL[r.format as TicketFormat]}{r.listingStatus !== "active" && r.listingStatus !== "paused" && !over ? ` · listing ${STATUS_LABEL[r.listingStatus].toLowerCase()}` : ""}</span>
        </Link>
        <span className="relative flex-none text-right">
          <span className="num block font-display text-[clamp(1.6rem,3vw,2.2rem)] leading-none font-extrabold tracking-[-0.04em]">{formatPaise(price * r.quantityRequested)}</span>
          <span className="mt-1 block text-[12.5px] text-[var(--band-ink)]">{r.quantityRequested > 1 ? `${r.quantityRequested} × ${formatPaise(price)}` : "1 ticket"}{r.agreedPricePaise !== null ? " · agreed" : all.length > 0 && live ? " · asking" : ""}</span>
        </span>
      </div>

      <div className="flex flex-none items-center gap-3 border-b border-rule px-4 py-3 sm:px-6">
        <Avatar id={r.counterpartId} name={r.counterpartName} className="size-10 text-[16px]" />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-[16px] font-semibold">{r.counterpartName}</p>
          <p className="truncate text-[13px] text-muted">{r.role === "seller" ? (handovers ? <span className="font-medium text-positive">{handovers} {handovers === 1 ? "handover" : "handovers"} done</span> : "New on ResTix") : "Selling this"}</p>
        </div>
        <ol aria-label="Progress" className="flex w-[8.5rem] flex-none gap-1 sm:w-56">
          {STEPS.map((s, i) => (
            <li key={s} aria-current={i === at - 1 ? "step" : undefined} className="min-w-0 flex-1">
              <span aria-hidden className={`block h-1 rounded-full ${i < at ? (stopped ? "bg-control-hover" : "bg-positive") : "bg-active"}`} />
              <span className={`mt-1.5 block truncate text-[11.5px] max-sm:sr-only ${i < at ? "font-semibold text-ink-soft" : "text-muted"}`}>{s}{i < at && <span className="sr-only">, done</span>}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="desk-scroll flex min-h-0 flex-1 flex-col px-4 py-5 sm:px-6">
        <ol aria-label="Conversation" className="mt-auto flex flex-col gap-2.5">
          <Said mine={r.role === "buyer"} at={r.createdAt}>{r.message}</Said>
          {views.map((o, i) => <Price key={o.id} offer={o} at={all[i].createdAt} qty={r.quantityRequested} />)}
          {r.agreedPricePaise !== null && !views.some((o) => o.status === "accepted") && <Note good>Agreed at {formatPaise(r.agreedPricePaise)} a ticket</Note>}
          {saidYes(r) && <Note good>{r.role === "seller" ? "You said yes" : `${first} said yes`}. Contact shared.</Note>}
          {r.sellerContactShared && (r.role === "buyer" || accepted) && <li className={r.role === "seller" ? "self-end" : "self-start"}><SharedContact text={r.sellerContactShared} /></li>}
          {r.status === "declined" && <Note>{r.role === "seller" ? "You passed on this one" : `${first} passed on this one`}</Note>}
          {r.status === "withdrawn" && <Note>{r.role === "buyer" ? "You took your request back" : `${first} took the request back`}</Note>}
          {r.status === "pending" && over && <Note>The event is over and nobody replied</Note>}
          {r.myOutcome && <Note good={r.myOutcome === "completed"}>You marked this {OUTCOME_LABEL[r.myOutcome]}{r.theirOutcome ? `; they marked it ${OUTCOME_LABEL[r.theirOutcome]}` : ""}</Note>}
        </ol>
      </div>

      <div className="deal-dock">
        {r.status === "pending" && !over ? (
          <Dock
            // A new offer or answer starts the dock fresh.
            key={all.map((o) => `${o.id}${o.status}`).join()}
            inquiryId={r.id} role={r.role} otherName={r.counterpartName} hasWhatsapp={hasWhatsapp} offers={views}
            agreedPricePaise={r.agreedPricePaise} askingPricePaise={each}
            faceValuePaise={faceValuePaise} transferPolicy={transferPolicy}
            canOffer={canOffer}
            canAccept={r.listingStatus === "active" || r.listingStatus === "paused"} canWithdraw={live}
          />
        ) : accepted && !over && !r.myOutcome ? (
          <div className="flex flex-col gap-3">
            {href && chat ? <WhatsAppButton href={href} preview={chat} name={first} phone={counterpartWhatsapp} /> : (
              <p className="text-[14px] text-muted">{r.role === "seller" ? `${first} didn't share a WhatsApp number, so they'll message you using what you shared.` : r.sellerContactShared ? `How to reach ${first} is in the conversation above.` : `${first} hasn't shared a WhatsApp number.`}</p>
            )}
            {r.role === "buyer" && <p className="text-[13px] text-muted">Meet somewhere public, or get it sent first. Check the ticket before you pay. ResTix can&apos;t recover money sent in advance.</p>}
            <details className="group border-t border-rule pt-1">
              <summary className="flex min-h-11 cursor-pointer list-none items-center text-[14px] font-semibold [&::-webkit-details-marker]:hidden"><span className="flex-1">Met already? Say how it went</span><span aria-hidden className="text-[20px] leading-none text-muted transition-transform duration-300 group-open:rotate-45">+</span></summary>
              <div className="pt-1 pb-2"><OutcomeForm inquiryId={r.id} />{r.role === "seller" && <div className="-ml-3 mt-1"><CloseAction inquiryId={r.id} /></div>}</div>
            </details>
          </div>
        ) : showOutcome ? (
          <div className="flex flex-col gap-3">
            <OutcomeForm inquiryId={r.id} />
            {href && <a href={href} target="_blank" rel="noopener noreferrer" className="tap self-start text-[14px] font-medium text-muted underline underline-offset-4">Message {first} on WhatsApp</a>}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 text-[14px] text-muted">
            <p className="min-w-0 flex-1">
              {r.myOutcome === "disputed" ? <>If you haven&apos;t yet, <Link href={`/listings/${r.listingId}`} className="underline">report it</Link> so a moderator can look.</>
                : r.role === "seller" && r.myOutcome === "completed" && r.listingStatus === "active" ? <>Your listing now shows {r.listingQuantity} {r.listingQuantity === 1 ? "ticket" : "tickets"} left, so it stays live. <Link href={`/listings/${r.listingId}#manage`} className="font-medium text-accent-strong underline">Manage it</Link> if they&apos;re gone too.</>
                : r.myOutcome === "completed" ? "Done. Nice one." : "Nothing left to do here."}
            </p>
            {r.role === "buyer" && r.myOutcome !== "completed" && <Link href="/tickets" className="inline-flex h-11 items-center rounded-full bg-raised px-4 font-semibold text-ink">Find another</Link>}
          </div>
        )}
      </div>
    </article>
  );
}

function Said({ mine, at, children }: { mine: boolean; at: Date; children: string }) {
  return (
    <li className={`flex max-w-[min(34rem,86%)] flex-col ${mine ? "items-end self-end" : "items-start self-start"}`}>
      <p className={`rounded-[22px] px-4 py-2.5 text-[15.5px] leading-relaxed whitespace-pre-line [overflow-wrap:anywhere] ${mine ? "rounded-br-[8px] bg-accent text-white" : "rounded-bl-[8px] bg-raised"}`}><span className="sr-only">{mine ? "You: " : "Them: "}</span>{children}</p>
      <span className="num mt-1 px-2 text-[11.5px] text-muted">{ago(at)}</span>
    </li>
  );
}

const OFFER_NOTE: Record<OfferView["status"], string> = { open: "on the table", accepted: "deal", declined: "passed", superseded: "countered", withdrawn: "taken back" };

/** An offer as a price tag in the conversation. */
function Price({ offer: o, at, qty }: { offer: OfferView; at: Date; qty: number }) {
  const old = o.status === "superseded" || o.status === "withdrawn" || o.status === "declined";
  return (
    <li className={`flex flex-col ${o.mine ? "items-end self-end" : "items-start self-start"}`}>
      <span className={`flex items-baseline gap-2.5 rounded-[22px] border px-4 py-2.5 ${o.mine ? "rounded-br-[8px]" : "rounded-bl-[8px]"} ${old ? "border-border text-muted" : o.status === "accepted" ? "border-positive-line bg-positive-soft text-positive-ink" : "border-accent bg-accent-soft text-accent-ink"}`}>
        <span className="sr-only">{o.mine ? "You offered " : "They offered "}</span>
        <span className={`num font-display text-[24px] leading-none font-extrabold tracking-[-0.03em] ${old ? "line-through decoration-2" : ""}`}>{formatPaise(o.amountPaise)}</span>
        <span className="text-[13px] font-medium">{qty > 1 ? "each · " : ""}{OFFER_NOTE[o.status]}</span>
      </span>
      <span className="num mt-1 px-2 text-[11.5px] text-muted">{ago(at)}</span>
    </li>
  );
}

function Note({ good, children }: { good?: boolean; children: ReactNode }) {
  return <li className={`my-1 inline-flex items-center gap-1.5 self-center rounded-full px-3.5 py-1.5 text-center text-[13px] font-medium ${good ? "bg-positive-soft text-positive-ink" : "bg-raised text-muted"}`}>{good && <Check className="size-3.5 flex-none" strokeWidth={3} aria-hidden />}<span>{children}</span></li>;
}
