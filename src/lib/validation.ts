import { z } from "zod";
import { parseRupees } from "./money";
import { fromLocalInput } from "./format";
import { defaultHandover, FORMATS, handoversFor, type TicketFormat } from "./listing-rules";
import { REPORT_REASONS, type ReportReason } from "./report-reasons";
import { normalizeWhatsapp } from "./phone";

// Strips control characters (keeping newlines and tabs) and trims. React escapes
// output, so this is about tidy data, not HTML safety.
export function cleanText(value: string): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮]/g, "").trim();
}

// Ten or more digits of any script, with up to three non-letters (space, dot, slash, bracket...)
// between each. Each step is one digit then a bounded gap, so it can't backtrack badly.
const PHONE_RE = /(?:\p{Nd}[^\p{L}\p{Nd}]{0,3}){10,}/u;
const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
const SPELLED_EMAIL_RE = /\b\w+\s*[([]at[)\]]\s*\w+|\b\w+\s+at\s+\w+\s+dot\s+\w{2,}/i;
const HANDLE_RE = /\b(?:wa\.me|whatsapp\.com|t\.me|telegram\.me|instagram\.com|instagr\.am|snapchat\.com)\b/i;
// Digits spelled out (English and Hinglish), seven or more in a row.
const SPELLED_DIGITS_RE = /(?:\b(?:zero|oh|one|two|three|four|five|six|seven|eight|nine|ek|do|teen|char|paanch|panch|chhe|saat|aath|nau)\b[^\p{L}\p{Nd}]{0,3}){7,}/iu;
// "dm me", "text me", "hit me up", "contact me": the conversation belongs in ResTix until a seller accepts.
const ASK_ME_RE = /\b(?:dm|pm|text|call|ping|msg|message|whats ?app|insta(?:gram)?|snap(?:chat)?|telegram|tg)\s+(?:me|us)\b|\bhit me up\b|\b(?:contact|reach)\s+me\b/i;
// A platform name followed by a handle ("insta diya_s1"), a Discord tag, any link, or a UPI id (name@bank, no dot).
const PLATFORM_HANDLE_RE = /\b(?:ig|insta(?:gram)?|snap(?:chat)?|telegram|tg|discord)\b\s+\S{3,}|\b\w+#\d{4}\b/i;
const LINK_RE = /\bhttps?:\/\/|\bwww\.|\b[a-z0-9-]+\.(?:com|in|me|ly|ee|io|app|co|link|gl|org|net)\//i;
const UPI_RE = /[\w.-]{2,}@[a-z]{2,}\b/i;
const AT_HANDLE_RE = /(?:^|[^\p{L}\p{Nd}])@[\p{L}\p{Nd}._]{3,}/u;
const NAMED_HANDLE_RE = /\b(?:ig|insta(?:gram)?|snap(?:chat)?|whats ?app|wa|telegram|tg)\s*[:@=-]\s*\S{3,}/i;

/** Folds look-alikes: full-width and styled characters become plain ones; invisible ones go. */
function fold(text: string): string {
  return text.normalize("NFKC").replace(/[\p{Cf}\p{Zl}\p{Zp}]/gu, "");
}

/**
 * Public listing text must not carry contact details; those are shared privately on accepting an
 * inquiry. Best effort: it catches the common ways of writing a number, email or handle, including
 * spaced out, full-width, Devanagari or with invisible characters. Reports and moderators handle the rest.
 */
export function containsContactDetails(text: string): boolean {
  const t = fold(text);
  return (
    PHONE_RE.test(t) || EMAIL_RE.test(t) || SPELLED_EMAIL_RE.test(t) || HANDLE_RE.test(t) || AT_HANDLE_RE.test(t) || NAMED_HANDLE_RE.test(t) ||
    SPELLED_DIGITS_RE.test(t) || ASK_ME_RE.test(t) || PLATFORM_HANDLE_RE.test(t) || LINK_RE.test(t) || UPI_RE.test(t)
  );
}


const optionalText = (max: number) =>
  z
    .string()
    .transform(cleanText)
    .pipe(z.string().max(max, `Keep this under ${max} characters.`))
    .optional()
    .transform((v) => (v ? v : null));

const publicText = (max: number) =>
  optionalText(max).refine((v) => v === null || !containsContactDetails(v), {
    message: "Keep phone numbers, emails, links, payment IDs and social handles out of public text (a long string of digits looks like a number too). You can share contact details privately when you accept a request.",
  });

// HTML checkboxes submit "on" when ticked and nothing otherwise.
const checkbox = z
  .string()
  .optional()
  .transform((v) => v === "on" || v === "true");

const rupees = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `Enter the ${label}.`)
    .transform((v, ctx) => {
      const paise = parseRupees(v);
      if (paise === null) {
        ctx.addIssue({ code: "custom", message: `Type the ${label} as a number, like 700 (up to ₹1,00,000).` });
        return z.NEVER;
      }
      return paise;
    });

const optionalRupees = (message: string) =>
  z
    .string()
    .trim()
    .optional()
    .transform((v, ctx) => {
      if (!v) return null;
      const paise = parseRupees(v);
      if (paise === null) {
        ctx.addIssue({ code: "custom", message });
        return z.NEVER;
      }
      return paise;
    });

export const listingInput = z
  .object({
    eventId: z.uuid("Choose an event."),
    ticketTypeId: z.uuid("Choose a ticket type."),
    // "digital" is what older forms and links sent; it meant a QR e-ticket.
    format: z.preprocess((v) => (v === "digital" ? "qr" : v), z.enum(FORMATS as [TicketFormat, ...TicketFormat[]], "Choose what kind of ticket it is.")),
    quantity: z.coerce.number("Enter how many tickets.").int().min(1, "List at least one ticket.").max(10, "List at most 10 tickets at once."),
    askingPrice: rupees("asking price"),
    originalPrice: optionalRupees("Enter the original price in rupees, or leave it blank."),
    priceNegotiable: checkbox,
    // Optional: the quick form leaves it out and the format decides (see defaultHandover).
    handoverMethod: z.enum(["in_person", "digital_transfer", "either"], "Choose how you'll hand it over.").optional(),
    // Multi-ticket deal: both blank, or both filled.
    bulkMinQuantity: z
      .string()
      .trim()
      .optional()
      .transform((v, ctx) => {
        if (!v) return null;
        const n = Number(v);
        if (!Number.isInteger(n) || n < 2 || n > 10) {
          ctx.addIssue({ code: "custom", message: "A multi-ticket deal starts at 2 to 10 tickets." });
          return z.NEVER;
        }
        return n;
      }),
    bulkPrice: optionalRupees("Enter the deal price per ticket in rupees, or leave it blank."),
    meetupArea: publicText(80),
    handoverNotes: publicText(500),
    sellerNotes: publicText(1000),
    expiresAt: z
      .string()
      .optional()
      .transform((v, ctx) => {
        if (!v) return null;
        const d = fromLocalInput(v);
        if (!d) {
          ctx.addIssue({ code: "custom", message: "Enter a valid date and time." });
          return z.NEVER;
        }
        return d;
      }),
    // Only students from these colleges may buy (empty: anyone who can see the event). The server
    // keeps only colleges the event is open to.
    // Missing (the form had no choice to make): an edit leaves the filter as it is.
    buyerScope: z.enum(["any", "only"]).optional(),
    buyerCollegeIds: z.array(z.uuid("Choose colleges from the list.")).max(40).optional().default([]),
  })
  .refine((v) => v.buyerScope !== "only" || v.buyerCollegeIds.length > 0, {
    path: ["buyerCollegeIds"],
    message: "Pick at least one college, or let anyone who can see the event buy.",
  })
  .transform((v) => ({ ...v, handoverMethod: v.handoverMethod ?? defaultHandover(v.format) }))
  .refine((v) => handoversFor(v.format).includes(v.handoverMethod), {
    path: ["handoverMethod"],
    message: "That handover doesn't fit this kind of ticket. Physical tickets are handed over in person; app transfers happen in the app.",
  })
  .refine((v) => (v.bulkMinQuantity === null) === (v.bulkPrice === null), {
    path: ["bulkPrice"],
    message: "Fill in both the number of tickets and the deal price, or leave both blank.",
  })
  .refine((v) => v.bulkMinQuantity === null || v.bulkMinQuantity <= v.quantity, {
    path: ["bulkMinQuantity"],
    message: "The deal can't need more tickets than you're listing.",
  })
  .refine((v) => v.bulkPrice === null || v.bulkPrice < v.askingPrice, {
    path: ["bulkPrice"],
    message: "The deal price has to be lower than your asking price.",
  });
export type ListingInput = z.output<typeof listingInput>;

// An offer in rupees, per ticket. Blank means "no offer" where the field is optional.
const offerAmount = (required: boolean) =>
  z
    .string()
    .optional()
    .transform((v, ctx) => {
      if (!v || !v.trim()) {
        if (required) ctx.addIssue({ code: "custom", message: "Type your offer as a number, like 750." });
        return null;
      }
      const paise = parseRupees(v);
      if (paise !== null && paise < 100) {
        ctx.addIssue({ code: "custom", message: "Offers start at ₹1." });
        return z.NEVER;
      }
      if (paise === null) {
        ctx.addIssue({ code: "custom", message: "Type your offer as a number, like 750." });
        return z.NEVER;
      }
      return paise;
    });

export const inquiryInput = z.object({
  listingId: z.uuid(),
  quantity: z.coerce.number().int().min(1).max(10),
  message: z
    .string()
    .transform(cleanText)
    .pipe(z.string().min(10, "Write at least a short note (10+ characters).").max(1000, "Keep it under 1000 characters.")),
  offer: offerAmount(false),
  // Whether the seller gets the buyer's WhatsApp if (and only when) they accept.
  shareWhatsapp: checkbox,
  // A number to save to the buyer's own profile for that, when they don't have one yet.
  whatsapp: z
    .string()
    .optional()
    .transform((v, ctx) => {
      if (!v || !v.trim()) return null;
      const e164 = normalizeWhatsapp(v);
      if (!e164) {
        ctx.addIssue({ code: "custom", message: "Enter a 10-digit mobile number, or +country code and number." });
        return z.NEVER;
      }
      return e164;
    }),
});

export const offerInput = z.object({
  inquiryId: z.uuid(),
  amount: offerAmount(true),
});

// Kept in their own module so the report form can list them without shipping zod to the browser.
export { REPORT_REASONS, type ReportReason };

export const reportInput = z
  .object({
    listingId: z.uuid().optional(),
    reportedUserId: z.uuid().optional(),
    reason: z.enum(Object.keys(REPORT_REASONS) as [ReportReason, ...ReportReason[]], "Choose a reason."),
    details: optionalText(2000),
  })
  .refine((v) => v.listingId || v.reportedUserId, { message: "Nothing to report." });

export { normalizeWhatsapp };

export const contactShareInput = z.object({
  inquiryId: z.uuid(),
  shareWhatsapp: checkbox,
  note: optionalText(200).refine((v) => v === null || !/<|>/.test(v), "Plain text only."),
});
