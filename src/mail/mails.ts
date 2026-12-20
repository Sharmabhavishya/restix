// What each email says. Short, like a text from a friend, exact about money and safety. Never a phone number, an
// email address or the words of a message: inboxes are read over shoulders and forwarded.
import { formatDateTime } from "@/lib/format";
import { formatPaise } from "@/lib/money";
import type { Art } from "./art";
import type { Mail } from "./template";

export interface MailEvent { id: string; name: string; category: string; photo: number | null; cover?: Buffer | null; college: string | null; startsAt: Date }
export interface MailDeal { event: MailEvent; other: string; quantity: number; type: string; pricePaise: number }

const art = (e: MailEvent): NonNullable<Art["event"]> => ({ id: e.id, category: e.category, photo: e.photo, cover: e.cover, college: e.college });
export const first = (name: string) => name.trim().split(/\s+/)[0] || "Someone";
const pack = (d: MailDeal) => [d.event.name, `${d.quantity} × ${d.type}`, formatDateTime(d.event.startsAt)];
const each = (q: number) => (q > 1 ? "each" : "");

export const requestMail = (d: MailDeal, offerPaise: number | null): Mail => ({
  subject: offerPaise ? `${first(d.other)} offers ${formatPaise(offerPaise)} for your ${d.event.name} ticket` : `${first(d.other)} wants your ${d.event.name} ticket`,
  preview: "Say yes or no. Your number stays hidden till you do.",
  art: { tag: offerPaise ? "new offer" : "new request", title: `${first(d.other)} wants ${d.quantity > 1 ? `your ${d.quantity} tickets` : "your ticket"}.`, event: art(d.event), facts: pack(d), big: formatPaise(offerPaise ?? d.pricePaise), bigNote: offerPaise ? `you asked ${formatPaise(d.pricePaise)}` : each(d.quantity) },
  lines: ["A quick yes or no helps. Your number stays hidden till you say yes."],
  button: `Answer ${first(d.other)}`, href: "/inquiries?tab=received",
});

export const yesMail = (d: MailDeal): Mail => ({
  subject: `${first(d.other)} said yes: ${d.event.name}`,
  preview: "Open ResTix to see how to reach them.",
  art: { tag: `${first(d.other)} said`, title: "it's a yes.", event: art(d.event), facts: pack(d), big: formatPaise(d.pricePaise), bigNote: each(d.quantity) },
  lines: [`Open ResTix to see how to reach ${first(d.other)}.`, "Look at the ticket first, then pay. ResTix can't get back money sent early."],
  button: "Set up the handover", href: "/inquiries?tab=sent",
});

export const passedMail = (d: MailDeal): Mail => ({
  subject: `${d.event.name}: that one's gone`,
  preview: "There may be others up.",
  art: { tag: "not this one", title: "on to the next.", event: art(d.event), facts: [d.event.name, `${first(d.other)} passed on your request`, formatDateTime(d.event.startsAt)] },
  lines: ["It happens. Others may be up, and new ones come in till the night itself."],
  button: "See other tickets", href: "/tickets",
});

export const offerMail = (d: MailDeal, amountPaise: number, toSeller: boolean): Mail => ({
  subject: `${first(d.other)} says ${formatPaise(amountPaise)}: ${d.event.name}`,
  preview: "Take it, counter it or pass.",
  art: { tag: toSeller ? "new offer" : "counter offer", title: `${first(d.other)} says ${formatPaise(amountPaise)}.`, event: art(d.event), facts: pack(d), big: formatPaise(amountPaise), bigNote: `asking ${formatPaise(d.pricePaise)}` },
  lines: ["Take it, counter it or pass. One tap each."],
  button: "See the offer", href: `/inquiries?tab=${toSeller ? "received" : "sent"}`,
});

export const wantedMail = (e: MailEvent, pricePaise: number, listingId: string): Mail => ({
  subject: `A ${e.name} ticket is up at ${formatPaise(pricePaise)}`,
  preview: "You said you want one.",
  art: { tag: "you wanted one", title: `${e.name}. it's up.`, event: art(e), facts: ["A ticket just landed", formatDateTime(e.startsAt)], big: formatPaise(pricePaise), bigNote: "asking" },
  lines: ["You said you want one, so you're hearing first. Check it before you pay, like any other."],
  button: "See the ticket", href: `/listings/${listingId}`,
});

export const stillMail = (e: MailEvent): Mail => ({
  subject: `Still have your ${e.name} ticket?`,
  preview: "One tap, so buyers know.",
  art: { tag: "it's soon", title: "still got it?", event: art(e), facts: [e.name, formatDateTime(e.startsAt)] },
  lines: ["Tap once so buyers know it's still there. Or mark it sold if it's gone."],
  button: "Tell buyers", href: "/selling?tab=live",
});

/** To the seller, when their ticket goes live. */
export const listedMail = (e: MailEvent, pricePaise: number, listingId: string): Mail => ({
  subject: `Your ${e.name} ticket is up`,
  preview: "Share it, and keep an eye on your inbox.",
  art: { tag: "you're live", title: "it's up.", event: art(e), facts: [e.name, formatDateTime(e.startsAt)], big: formatPaise(pricePaise), bigNote: "asking" },
  lines: ["Buyers can ask for it now. Share the link in your groups to sell it faster.", "Hand it over or send it first, then take the money. Never the other way round."],
  button: "See your ticket", href: `/listings/${listingId}`,
});

/** To the student who asked for an event, once a moderator puts it up. */
export const eventApprovedMail = (e: MailEvent, slug: string): Mail => ({
  subject: `${e.name} is up on ResTix`,
  preview: "Your event request was approved. List your ticket now.",
  art: { tag: "event approved", title: `${e.name}. it's up.`, event: art(e), facts: ["Your event request is live", formatDateTime(e.startsAt)] },
  lines: ["The event you asked for is now live on ResTix.", "You can put your ticket up straight away, or share it with others on campus."],
  button: "Sell your ticket", href: `/sell?event=${slug}`,
});

/** The morning after the night, to both people in a deal: did the handover happen? */
export const afterMail = (d: MailDeal, asSeller: boolean): Mail => ({
  subject: `${d.event.name}: did the handover happen?`,
  preview: "One tap, so the next buyer knows who to trust.",
  art: { tag: "how'd it go?", title: "did it happen?", event: art(d.event), facts: [d.event.name, `${asSeller ? "With" : "From"} ${first(d.other)}`, formatDateTime(d.event.startsAt)] },
  lines: [
    `Tell us if the handover with ${first(d.other)} happened. It takes one tap, and it's how good sellers stand out.`,
    "If something went wrong, say so there too. A moderator reads every one.",
  ],
  button: "Tell us", href: `/inquiries?tab=${asSeller ? "received" : "sent"}`,
});

const NOT_YOU = "If this wasn't you, change your Google password and reply to this email.";
/** The first sign-in. Says what ResTix is, and that alerts are on. Static art so it caches across sign-ins. */
export const welcomeMail = (at: Date): Mail => ({
  subject: "Welcome to ResTix. You're in.",
  preview: "Spare ticket? Sell it. Missed out? Find one.",
  art: { tag: "welcome", title: "you're in.", facts: ["Your account is ready", "Verified campus Google account"] },
  lines: [
    `Joined on ${formatDateTime(at)} (India time).`,
    "Spare fest ticket? Put it up. Missed out? Find one from another student.",
    "You pay each other directly, never through ResTix. So look at the ticket first, then pay.",
    "We'll email you when someone asks for your ticket or answers you. You can switch that off in Account.",
    NOT_YOU,
  ],
  button: "Find your first ticket", href: "/tickets",
  why: "You get this once, because you just joined.",
});

/** Every later sign-in. Static art so it caches cleanly; exact time stays in the text. */
export const signInMail = (at: Date): Mail => ({
  subject: "You signed in to ResTix",
  preview: "Was this you? Then you're all set.",
  art: { tag: "signed in", title: "you're back.", facts: ["New sign-in", "With your Google account"] },
  lines: [`Signed in on ${formatDateTime(at)} (India time). Was this you? Then you're all set.`, NOT_YOU],
  button: "See what's up", href: "/tickets",
  why: "You get this to help notice an unexpected sign-in.",
});

/** For the people running ResTix: something needs a decision. Says what kind, never the details. */
export const deskMail = (o: { subject: string; tag: string; title: string; facts: string[]; big?: string; bigNote?: string; line: string; button: string; href: string; event?: MailEvent }): Mail => ({
  subject: o.subject, preview: o.line,
  art: { tag: o.tag, title: o.title, facts: o.facts, big: o.big, bigNote: o.bigNote, event: o.event ? art(o.event) : undefined },
  lines: [o.line], button: o.button, href: o.href,
});
