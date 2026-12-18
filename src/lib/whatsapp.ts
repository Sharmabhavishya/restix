// WhatsApp deep links with the first message already written. Pure, so the wording is tested.
//
// They only ever appear after a seller accepts a request: until then nobody's number is shared.
// Every message ends with a short "sent via ResTix" line, so the deal is credited to the site.
import { formatPaise } from "./money";
import type { TicketFormat } from "./listing-rules";

const E164 = /^\+[1-9]\d{7,14}$/;

/** wa.me link to one number. Null for a missing or malformed number. */
export function waLink(e164: string | null, text: string): string | null {
  if (e164 === null || !E164.test(e164)) return null;
  return `https://wa.me/${e164.slice(1)}?text=${encodeURIComponent(text)}`;
}

export interface DealContext {
  buyerName: string;
  sellerName: string;
  eventName: string;
  ticketTypeName: string;
  quantity: number;
  /** Price per ticket the two agreed on (an accepted offer, the multi-ticket deal, or the asking
   *  price); null while an offer is still open, so the message doesn't claim a price nobody agreed. */
  unitPricePaise: number | null;
  format: TicketFormat;
  /** Where ResTix lives, e.g. "restix.app", for the sign-off. */
  site: string;
}

const SENT_ONLINE: readonly TicketFormat[] = ["qr", "email", "app"];

const first = (name: string) => name.trim().split(/\s+/)[0] || "there";

/** "your ticket" / "the 3 Day passes": the thing itself, the way people say it. */
function what(c: DealContext): string {
  const type = c.ticketTypeName.trim();
  if (c.quantity === 1) return `the ${c.eventName} ${type.toLowerCase() === "general" || !type ? "ticket" : `${type}`}`;
  return `the ${c.quantity} ${c.eventName} tickets`; // "Day pass" -> "passes", "Entry" -> ?: plurals of type names go wrong, so say tickets
}

function price(c: DealContext & { unitPricePaise: number }): string {
  return c.quantity === 1
    ? formatPaise(c.unitPricePaise)
    : `${formatPaise(c.unitPricePaise)} each (${formatPaise(c.unitPricePaise * c.quantity)} total)`;
}

function signOff(c: DealContext): string {
  return `\n\n(via ResTix · ${c.site})`;
}

// Written the way a student texts: short, warm, lower case. Two rules never change: no price nobody agreed to, and the
// ticket comes before the money (sent first if it travels online, looked at first if it's handed over).

/** The seller's first message to the buyer they just accepted. */
export function sellerOpener(c: DealContext): string {
  const deal = c.unitPricePaise === null ? "let's sort out the price here." : `${price({ ...c, unitPricePaise: c.unitPricePaise })} like we said.`;
  const next = SENT_ONLINE.includes(c.format)
    ? "I'll send it to you here, pay once you've checked it 👍"
    : "when and where works for you? you can check it before you pay 👍";
  return `hey ${first(c.buyerName)}! ${first(c.sellerName)} here, from ResTix 👋 ${what(c)} ${c.quantity === 1 ? "is" : "are"} yours, ${deal} ${next}${signOff(c)}`;
}

/** The buyer's first message to the seller who accepted them. */
export function buyerOpener(c: DealContext): string {
  const deal = c.unitPricePaise === null ? "let's sort out the price here." : `${price({ ...c, unitPricePaise: c.unitPricePaise })} works for me.`;
  const next = SENT_ONLINE.includes(c.format)
    ? "send it over whenever you can, I'll pay as soon as it's in 🙌"
    : "when and where can we meet? I'll pay once I've seen it 🙌";
  return `hey ${first(c.sellerName)}! ${first(c.buyerName)} here, from ResTix. thanks for saying yes to ${what(c)}. ${deal} ${next}${signOff(c)}`;
}
