"use client";

import { useState, useTransition } from "react";
import { isStalePage, STALE_PAGE } from "@/lib/stale-page";
import { testAlert } from "./actions";
import { buttonClass } from "@/components/ui/button";

export function TestAlert() {
  const [note, setNote] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <span className="flex flex-wrap items-center gap-3">
      <button type="button" disabled={pending} className={buttonClass("secondary", "sm")} onClick={() => start(async () => { const r = await testAlert().catch((e) => ({ ok: false, error: isStalePage(e) ? STALE_PAGE : "That didn't send. Try again." })); setNote(r.ok ? "Sent. Check the inbox." : r.error ?? "That didn't work."); })}>
        {pending ? "Sending…" : "Send a test"}
      </button>
      {note && <span role="status" className="text-[14px]">{note}</span>}
    </span>
  );
}
