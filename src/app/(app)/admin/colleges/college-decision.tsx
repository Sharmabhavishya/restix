"use client";

import { useState, useTransition } from "react";
import { decideCollege } from "../actions";
import { buttonClass } from "@/components/ui/button";

/** One tap answers everyone who asked for the same college. */
export function CollegeDecision({ ids }: { ids: string[] }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const decide = (status: "added" | "declined") => start(async () => {
    for (const id of ids) {
      const f = new FormData(); f.set("id", id); f.set("status", status);
      const r = await decideCollege({}, f);
      if (r.error) { setError(r.error); return; }
    }
  });
  return (
    <div className="mt-auto flex flex-wrap items-center gap-2">
      <button type="button" disabled={pending} onClick={() => decide("added")} className={buttonClass("buy")}>{pending ? "Saving…" : "I've added it"}</button>
      <button type="button" disabled={pending} onClick={() => decide("declined")} className={buttonClass("ghost")}>Decline</button>
      {error && <p role="alert" className="text-[14px] font-medium text-negative">{error}</p>}
    </div>
  );
}
