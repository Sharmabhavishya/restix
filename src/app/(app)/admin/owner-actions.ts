"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { formValues, type ActionState } from "@/lib/action-state";
import { parseRupees } from "@/lib/money";
import { cleanText } from "@/lib/validation";
import { getViewer, type Viewer } from "@/server/auth/viewer";
import { closeDeal, deleteListing, deleteStudent, editListing, editStudent, reopenAccount, saveSiteSettings, takeDownEverything } from "@/server/owner";

// Actions only the person who runs ResTix has. The server functions check the role again in their own transaction.

const uuid = z.uuid();
const OWNER_ONLY: ActionState = { error: "Only the person who runs ResTix can do that." };

async function owner(): Promise<Viewer | null> {
  const v = await getViewer();
  return v?.platform && v.access === "ok" ? v : null;
}
const id = (data: FormData, key: string): string | null => { const v = String(data.get(key) ?? ""); return uuid.safeParse(v).success ? v : null; };
const reasonOf = (data: FormData): string | null => { const r = cleanText(String(data.get("reason") ?? "")); return r.length >= 3 && r.length <= 1000 ? r : null; };
const needReason = (data: FormData): ActionState => ({ fieldErrors: { reason: "Write a short reason (it goes in the audit log)." }, values: formValues(data) });

function finish(result: { ok: boolean; error?: string; message?: string }, data: FormData): ActionState {
  if (!result.ok) return { error: result.error, values: formValues(data) };
  revalidatePath("/", "layout");
  return { ok: true, message: result.message };
}

export async function saveControls(_prev: ActionState, data: FormData): Promise<ActionState> {
  const me = await owner();
  if (!me) return OWNER_ONLY;
  const notice = cleanText(String(data.get("notice") ?? "")).replace(/\s+/g, " ");
  if (notice.length > 200) return { fieldErrors: { notice: "Keep it under 200 characters." }, values: formValues(data) };
  const on = (k: string) => data.get(k) === "on";
  return finish(await saveSiteSettings(me.id, { sellingOn: on("selling"), requestsOn: on("requests"), joiningOn: on("joining"), emailsOn: on("emails"), notice: notice || null }), data);
}

export async function editListingAction(_prev: ActionState, data: FormData): Promise<ActionState> {
  const me = await owner();
  if (!me) return OWNER_ONLY;
  const listingId = id(data, "listingId");
  if (!listingId) return { error: "Invalid request." };
  const pricePaise = parseRupees(String(data.get("price") ?? ""));
  const quantity = Number(data.get("quantity"));
  if (pricePaise === null || pricePaise <= 0) return { fieldErrors: { price: "Enter a price in rupees." }, values: formValues(data) };
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) return { fieldErrors: { quantity: "1 to 20." }, values: formValues(data) };
  const reason = reasonOf(data);
  if (!reason) return needReason(data);
  return finish(await editListing(me.id, { listingId, pricePaise, quantity, clearNotes: data.get("clearNotes") === "on", reason }), data);
}

/** The two that need only a reason: delete a listing, stop a deal. */
export async function ownerDecision(_prev: ActionState, data: FormData): Promise<ActionState> {
  const me = await owner();
  if (!me) return OWNER_ONLY;
  const target = id(data, "target");
  const op = data.get("op");
  if (!target || (op !== "delete-listing" && op !== "close-deal" && op !== "reopen")) return { error: "Invalid request." };
  const reason = reasonOf(data);
  if (!reason) return needReason(data);
  return finish(
    op === "delete-listing" ? await deleteListing(me.id, { listingId: target, reason })
      : op === "close-deal" ? await closeDeal(me.id, { inquiryId: target, reason })
        : await reopenAccount(me.id, { userId: target, reason }),
    data,
  );
}

export async function editStudentAction(_prev: ActionState, data: FormData): Promise<ActionState> {
  const me = await owner();
  if (!me) return OWNER_ONLY;
  const [userId, collegeId] = [id(data, "userId"), id(data, "collegeId")];
  if (!userId || !collegeId) return { error: "Invalid request." };
  const reason = reasonOf(data);
  if (!reason) return needReason(data);
  return finish(await editStudent(me.id, { userId, collegeId, name: String(data.get("name") ?? ""), number: String(data.get("number") ?? ""), reason }), data);
}

/** Deletes someone's account for good. */
export async function deleteStudentAction(_prev: ActionState, data: FormData): Promise<ActionState> {
  const me = await owner();
  if (!me) return OWNER_ONLY;
  const userId = id(data, "userId");
  if (!userId) return { error: "Invalid request." };
  const reason = reasonOf(data);
  if (!reason) return needReason(data);
  const result = await deleteStudent(me.id, { userId, confirmName: String(data.get("confirmName") ?? ""), reason });
  if (!result.ok) return { error: result.error, values: formValues(data) };
  revalidatePath("/", "layout");
  redirect("/admin/users?deleted=1");
}

/** Takes down every ticket on the site. */
export async function takeDownEverythingAction(_prev: ActionState, data: FormData): Promise<ActionState> {
  const me = await owner();
  if (!me) return OWNER_ONLY;
  const reason = reasonOf(data);
  if (!reason) return needReason(data);
  return finish(await takeDownEverything(me.id, { confirm: String(data.get("confirm") ?? ""), reason }), data);
}
