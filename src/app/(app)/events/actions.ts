"use server";

import type { PileTicket } from "@/components/stack-grid";
import { searchListings } from "@/server/listings";
import { toPileTicket } from "@/server/pile";
import { revalidatePath, updateTag } from "next/cache";
import { PUBLIC_EVENTS_TAG } from "@/server/events";
import { z } from "zod";
import { fieldErrors, formValues, type ActionState } from "@/lib/action-state";
import { cleanText } from "@/lib/validation";
import { getViewer, writeBlockReason } from "@/server/auth/viewer";
import { redirect } from "next/navigation";
import { approveSuggestion, decideSuggestion, suggestEvent, suggestionInput } from "@/server/event-admin";
import { processCover, type Cover } from "@/server/event-covers";
import { eventDemand, setWant, setWantDetails, type Demand } from "@/server/wants";
import { parseRupees } from "@/lib/money";

export async function suggest(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const viewer = await getViewer();
  const blocked = writeBlockReason(viewer);
  if (blocked) return { error: blocked };
  const parsed = suggestionInput.safeParse({
    name: formData.get("name") ?? "",
    startsAt: formData.get("startsAt") || undefined,
    venue: formData.get("venue") ?? undefined,
    category: formData.get("category") || undefined,
    details: formData.get("details") ?? undefined,
    ticketFormat: formData.get("ticketFormat") ?? undefined,
    photo: formData.get("photo") ?? undefined,
    audience: formData.get("audience") ?? undefined,
    audienceCollegeIds: formData.get("audience") === "selected" ? formData.getAll("audienceCollege").map(String) : [],
    // Ticked presets plus anything typed into "Other levels".
    ticketTypes: [...formData.getAll("ticketTypes"), formData.get("otherTypes") ?? ""].filter((v): v is string => typeof v === "string"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values: formValues(formData) };
  // The picture is checked before anything is saved.
  const upload = formData.get("cover");
  let cover: Cover | null = null;
  if (upload instanceof File && upload.size > 0) {
    const processed = await processCover(upload);
    if (!processed.ok) return { fieldErrors: { cover: processed.error }, values: formValues(formData) };
    cover = processed.cover;
  }
  const result = await suggestEvent(viewer!.id, parsed.data, cover);
  if (!result.ok) return { error: result.error, values: formValues(formData) };
  revalidatePath("/events");
  revalidatePath("/sell");
  revalidatePath("/admin/events");
  return { ok: true, message: `sent. an admin checks it, and once it's approved it shows up for ${parsed.data.audience === "all" ? "every college" : parsed.data.audience === "selected" ? "the colleges you picked" : "your college"} and you can list your ticket.` };
}

export async function decide(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const viewer = await getViewer();
  if (!viewer?.role || viewer.access !== "ok") return { error: "Moderators only." };
  const id = String(formData.get("id") ?? "");
  const status = formData.get("status");
  if (!z.uuid().safeParse(id).success || (status !== "approve" && status !== "declined")) return { error: "Invalid request." };
  const note = cleanText(String(formData.get("note") ?? "")).slice(0, 500) || null;
  if (status === "approve") {
    const result = await approveSuggestion(viewer.id, id, note);
    if (!result.ok) return { error: result.error };
    // Live the moment it's approved: every page that lists events is refreshed.
    updateTag(PUBLIC_EVENTS_TAG); // the new event shows on the public pages at once
    revalidatePath("/", "layout");
    redirect(`/events/${result.slug}`);
  }
  const result = await decideSuggestion(viewer.id, { id, status, note });
  if (!result.ok) return { error: result.error };
  revalidatePath("/admin/events");
  revalidatePath("/events");
  revalidatePath("/sell");
  return { ok: true, message: "Declined." };
}

/** "I want a ticket" for an event, or not any more. Returns the new state for the button. */
export async function toggleWant(eventId: string, want: boolean): Promise<{ ok: boolean; wanted?: boolean; error?: string }> {
  const viewer = await getViewer();
  const blocked = writeBlockReason(viewer);
  if (blocked) return { ok: false, error: blocked };
  if (!z.uuid().safeParse(eventId).success || typeof want !== "boolean") return { ok: false, error: "Invalid request." };
  const result = await setWant(viewer!.id, eventId, want);
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath("/events");
  revalidatePath("/events/[slug]", "page");
  return { ok: true, wanted: result.wanted };
}

/** How many tickets someone wants and their top price, set on the event page. */
export async function saveWant(eventId: string, quantity: number, maxPrice: string): Promise<{ ok: boolean; error?: string }> {
  const viewer = await getViewer();
  const blocked = writeBlockReason(viewer);
  if (blocked) return { ok: false, error: blocked };
  if (!z.uuid().safeParse(eventId).success || !Number.isInteger(quantity) || quantity < 1 || quantity > 10 || typeof maxPrice !== "string") return { ok: false, error: "Invalid request." };
  const paise = maxPrice.trim() ? parseRupees(maxPrice) : null;
  if (maxPrice.trim() && (paise === null || paise < 100)) return { ok: false, error: "Type the price as a number, like 500." };
  const result = await setWantDetails(viewer!.id, eventId, { quantity, maxPricePaise: paise });
  if (!result.ok) return result;
  revalidatePath("/events");
  revalidatePath("/events/[slug]", "page");
  return result;
}

/** Anonymous totals for the sell form: how many would pay what. */
export async function demandAction(eventId: string): Promise<Demand | null> {
  const viewer = await getViewer();
  if (!viewer || viewer.access !== "ok" || !z.uuid().safeParse(eventId).success) return null;
  return eventDemand(viewer.id, eventId);
}

/** An event's cheapest tickets, for the view a poster opens into (RLS decides what the viewer can see). */
export async function eventTickets(slug: string): Promise<{ items: PileTicket[]; total: number } | null> {
  const viewer = await getViewer();
  if (!viewer || (viewer.access !== "ok" && viewer.access !== "restricted") || !/^[a-z0-9-]{2,80}$/.test(slug)) return null;
  const { items, total } = await searchListings(viewer.id, { event: slug, sort: "price_asc" });
  return { items: items.slice(0, 9).map((l) => toPileTicket(l, viewer.id)), total };
}
