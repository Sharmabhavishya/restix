"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fieldErrors, formValues, type ActionState } from "@/lib/action-state";
import { normalizeWhatsapp } from "@/lib/phone";
import { getViewer, writeBlockReason } from "@/server/auth/viewer";
import { updateProfile } from "@/server/profile";

const phoneSchema = z.object({
  whatsapp: z.string().transform((v, ctx) => {
    const n = normalizeWhatsapp(v.trim());
    if (!n) {
      ctx.addIssue({
        code: "custom",
        message: "Enter a 10-digit Indian mobile number, or the full number with its country code.",
      });
      return z.NEVER;
    }
    return n;
  }),
});

export async function savePhoneInline(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const viewer = await getViewer();
  const blocked = writeBlockReason(viewer);
  if (!viewer || blocked) return { error: blocked ?? "Please sign in." };

  const parsed = phoneSchema.safeParse({ whatsapp: String(formData.get("whatsapp") ?? "") });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values: formValues(formData) };

  const result = await updateProfile(viewer.id, { whatsapp: parsed.data.whatsapp });
  if (!result.ok) return { error: result.error, values: formValues(formData) };

  revalidatePath("/inquiries");
  revalidatePath("/account");
  return { ok: true, message: "Number saved." };
}
