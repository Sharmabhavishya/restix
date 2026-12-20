"use server";

import { headers } from "next/headers";
import { fieldErrors, formValues, type ActionState } from "@/lib/action-state";
import { collegeRequestInput, requestCollege } from "@/server/college-requests";

/** Public: "add my college". No account needed, so it is rate limited by address and in total. */
export async function askForCollege(_prev: ActionState, formData: FormData): Promise<ActionState> {
  // Hidden from people, filled in by simple bots: say thanks and drop it.
  if (formData.get("website")) return { ok: true };
  const parsed = collegeRequestInput.safeParse({
    name: formData.get("name") ?? "", emailDomain: formData.get("emailDomain") ?? undefined, contactEmail: formData.get("contactEmail") ?? undefined,
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values: formValues(formData) };
  const h = await headers();
  const ip = h.get("x-real-ip")?.trim() || h.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";
  const result = await requestCollege(parsed.data, ip);
  return result.ok ? { ok: true } : { error: result.error, values: formValues(formData) };
}
