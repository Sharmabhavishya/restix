"use client";

import { useState, useTransition } from "react";
import { confirmStill, listingAction } from "@/app/(app)/listings/actions";
import { useFormAction } from "@/lib/use-form-action";
import { playDone } from "@/lib/sound";
import { HoldButton } from "./ui/hold-button";

/** Close to the event, one tap keeps a listing honest: still there, or gone. */
export function StillHaveIt({ listingId, version }: { listingId: string; version: number }) {
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const { state, form } = useFormAction(listingAction);
  const yes = () => start(async () => {
    const r = await confirmStill(listingId).catch(() => ({ ok: false }));
    if (r.ok) { setDone(true); playDone(); } else setError("That didn't save. Try again.");
  });
  if (done) return <p role="status" className="rounded-[14px] bg-positive-soft px-4 py-3 text-[14px] font-medium text-positive-ink">Nice. Buyers now see “Confirmed today”.</p>;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-sticker px-4 py-3 text-sticker-ink">
      <p className="text-[15px] font-semibold">It&apos;s soon. Still have it?</p>
      <div className="flex items-center gap-2">
        <button type="button" onClick={yes} disabled={pending} className="h-11 rounded-full bg-[#1d1f20] px-4 text-[14px] font-semibold text-white active:scale-[0.97] sm:h-9">{pending ? "Saving…" : "Yes"}</button>
        <form {...form}>
          <input type="hidden" name="listingId" value={listingId} /><input type="hidden" name="version" value={version} />
          <HoldButton name="action" value="mark_sold" variant="ghost" pendingLabel="…" className="rounded-full! text-sticker-ink! sm:h-9!">{"It's gone"}</HoldButton>
        </form>
      </div>
      {(error || state.error) && <p role="alert" className="w-full text-[13px] font-medium">{error ?? state.error}</p>}
    </div>
  );
}
