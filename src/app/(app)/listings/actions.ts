"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fieldErrors, formValues, type ActionState } from "@/lib/action-state";
import { inquiryInput, listingInput, reportInput } from "@/lib/validation";
import type { SellerAction } from "@/lib/listing-rules";
import { getViewer, writeBlockReason } from "@/server/auth/viewer";
import { parseRupees } from "@/lib/money";
import { changePrice, confirmListing, createListing, marketHint, sellerAction, updateListing, type MarketHint } from "@/server/listings";
import { sendInquiry } from "@/server/inquiries";
import { privateProfile } from "@/server/profile";
import { submitReport } from "@/server/moderation";
import { setSaved } from "@/server/saved";

function listingFields(formData: FormData) {
  return {
    eventId: formData.get("eventId"),
    ticketTypeId: formData.get("ticketTypeId"),
    format: formData.get("format"),
    quantity: formData.get("quantity"),
    askingPrice: formData.get("askingPrice") ?? "",
    originalPrice: formData.get("originalPrice") ?? undefined,
    priceNegotiable: formData.get("priceNegotiable") ?? undefined,
    // Blank or missing: the format decides (see defaultHandover).
    handoverMethod: formData.get("handoverMethod") || undefined,
    bulkMinQuantity: formData.get("bulkMinQuantity") ?? undefined,
    bulkPrice: formData.get("bulkPrice") ?? undefined,
    meetupArea: formData.get("meetupArea") ?? undefined,
    handoverNotes: formData.get("handoverNotes") ?? undefined,
    sellerNotes: formData.get("sellerNotes") ?? undefined,
    expiresAt: formData.get("expiresAt") || undefined,
    buyerScope: formData.get("buyerScope") || undefined,
    buyerCollegeIds: formData.get("buyerScope") === "only" ? formData.getAll("buyerCollege").map(String) : [],
  };
}

export async function saveListing(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const viewer = await getViewer();
  const blocked = writeBlockReason(viewer);
  if (blocked) return { error: blocked, values: formValues(formData) };

  const parsed = listingInput.safeParse(listingFields(formData));
  if (!parsed.success) {
    return { error: "Fix the highlighted fields.", fieldErrors: fieldErrors(parsed.error), values: formValues(formData) };
  }
  const intent = formData.get("intent") === "draft" ? "draft" : "publish";
  const listingId = formData.get("listingId");
  let id: string;
  let note: string | undefined;
  if (typeof listingId === "string" && listingId) {
    const version = Number(formData.get("version"));
    const result = await updateListing(viewer!.id, listingId, version, parsed.data);
    if (!result.ok) return { error: result.error, fieldErrors: result.field ? { [result.field]: result.error } : undefined, values: formValues(formData) };
    id = result.id;
  } else {
    const result = await createListing(viewer!.id, parsed.data, intent);
    if (!result.ok) return { error: result.error, fieldErrors: result.field ? { [result.field]: result.error } : undefined, values: formValues(formData) };
    id = result.id;
    note = result.message;
  }
  revalidatePath("/selling");
  revalidatePath("/tickets");
  redirect(`/listings/${id}?saved=${listingId ? "edited" : note ? "review" : intent}`);
}

/** The price stepper on My listings. */
export async function setPrice(listingId: string, version: number, typed: string): Promise<{ ok: boolean; error?: string }> {
  const viewer = await getViewer();
  const blocked = writeBlockReason(viewer);
  if (blocked) return { ok: false, error: blocked };
  const paise = parseRupees(String(typed).slice(0, 20));
  if (!z.uuid().safeParse(listingId).success || !Number.isInteger(version) || paise === null || paise <= 0 || paise > 10_000_000) return { ok: false, error: "Type a price between ₹1 and ₹1,00,000." };
  const r = await changePrice(viewer!.id, listingId, version, paise);
  if (!r.ok) return { ok: false, error: r.error };
  revalidatePath("/selling"); revalidatePath("/tickets"); revalidatePath(`/listings/${listingId}`);
  return { ok: true };
}

const ACTIONS: SellerAction[] = ["publish", "pause", "resume", "mark_sold", "mark_unavailable", "withdraw", "delete"];

export async function listingAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const viewer = await getViewer();
  // Sellers may always close or delete their own listings, even when restricted.
  const action = String(formData.get("action")) as SellerAction;
  if (!ACTIONS.includes(action)) return { error: "Unknown action." };
  const closing = action === "mark_sold" || action === "mark_unavailable" || action === "pause" || action === "delete" || action === "withdraw";
  const blocked = writeBlockReason(viewer);
  if (!viewer || (blocked && !(closing && viewer.access === "restricted"))) return { error: blocked ?? "Please sign in." };

  const id = String(formData.get("listingId") ?? "");
  const version = Number(formData.get("version"));
  if (!z.uuid().safeParse(id).success || !Number.isInteger(version)) return { error: "Invalid request." };
  const result = await sellerAction(viewer.id, id, version, action);
  if (!result.ok) return { error: result.error };
  revalidatePath("/selling");
  revalidatePath("/tickets");
  if (action === "delete") redirect("/selling?deleted=1");
  revalidatePath(`/listings/${id}`);
  return { ok: true, message: result.message ?? DONE[action] };
}

const DONE: Record<SellerAction, string> = {
  publish: "Live! People can find it now.",
  pause: "Paused. It's hidden from search until you resume.",
  resume: "Back up and visible.",
  mark_sold: "Marked sold. Nice one.",
  mark_unavailable: "Taken down.",
  withdraw: "Moved back to drafts.",
  edit: "Saved.",
  delete: "Deleted.",
};

export async function contactSeller(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const viewer = await getViewer();
  const blocked = writeBlockReason(viewer);
  if (blocked) return { error: blocked, values: formValues(formData) };
  const parsed = inquiryInput.safeParse({
    listingId: formData.get("listingId"),
    quantity: formData.get("quantity"),
    message: formData.get("message") ?? "",
    offer: formData.get("offer") ?? undefined,
    shareWhatsapp: formData.get("shareWhatsapp") ?? undefined,
    whatsapp: formData.get("whatsapp") ?? undefined,
  });
  if (!parsed.success) return { error: "Check the highlighted fields.", fieldErrors: fieldErrors(parsed.error), values: formValues(formData) };
  const { offer, ...rest } = parsed.data;
  if (rest.shareWhatsapp && !rest.whatsapp && !(await privateProfile(viewer!.id))?.whatsappNumber) {
    return { error: "Add your number, or untick the WhatsApp box.", fieldErrors: { whatsapp: "Add your WhatsApp number, or untick the box above to send without it." }, values: formValues(formData) };
  }
  const result = await sendInquiry(viewer!.id, { ...rest, offerPaise: offer });
  // A complaint about the offer belongs beside the offer.
  if (!result.ok) {
    const aboutOffer = Boolean(offer) && /\boffers? can't go above/i.test(result.error);
    return { error: aboutOffer ? "Check the highlighted fields." : result.error, fieldErrors: aboutOffer ? { offer: result.error } : undefined, values: formValues(formData) };
  }
  revalidatePath(`/listings/${parsed.data.listingId}`);
  revalidatePath("/inquiries");
  return { ok: true, message: offer ? "Sent, with your offer. The seller can take it, counter or pass." : "Sent. You'll see the seller's reply in Inquiries." };
}

export async function reportListing(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const viewer = await getViewer();
  const blocked = writeBlockReason(viewer);
  if (blocked) return { error: blocked, values: formValues(formData) };
  const parsed = reportInput.safeParse({
    listingId: formData.get("listingId") || undefined,
    reportedUserId: formData.get("reportedUserId") || undefined,
    reason: formData.get("reason"),
    details: formData.get("details") ?? undefined,
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values: formValues(formData) };
  const result = await submitReport(viewer!.id, parsed.data);
  return result.ok ? { ok: true, message: result.message } : { error: result.error, values: formValues(formData) };
}

/** Saves or unsaves a listing. Called from the heart button; the result drives its state. */
/** What others are asking for the same ticket type, shown under the price field. */
export async function marketHintAction(eventId: string, ticketTypeId: string): Promise<MarketHint | null> {
  const viewer = await getViewer();
  if (!viewer || viewer.access !== "ok" || !z.uuid().safeParse(eventId).success || !z.uuid().safeParse(ticketTypeId).success) return null;
  return marketHint(viewer.id, eventId, ticketTypeId);
}

export async function toggleSaved(listingId: string, save: boolean): Promise<{ ok: boolean; saved?: boolean; error?: string }> {
  const viewer = await getViewer();
  const blocked = writeBlockReason(viewer);
  if (blocked) return { ok: false, error: blocked };
  if (!z.uuid().safeParse(listingId).success || typeof save !== "boolean") return { ok: false, error: "Invalid request." };
  const result = await setSaved(viewer!.id, listingId, save);
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath("/tickets");
  return { ok: true, saved: result.saved };
}

/** "Yes, I still have it", from My listings. */
export async function confirmStill(listingId: string): Promise<{ ok: boolean }> {
  const viewer = await getViewer();
  if (writeBlockReason(viewer) || !z.uuid().safeParse(listingId).success) return { ok: false };
  const ok = await confirmListing(viewer!.id, listingId);
  if (ok) { revalidatePath("/tickets"); revalidatePath(`/listings/${listingId}`); }
  return { ok };
}
