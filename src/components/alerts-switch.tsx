"use client";

import { useState, useTransition } from "react";
import { setAlerts } from "@/app/(app)/account/actions";
import { isStalePage, STALE_PAGE } from "@/lib/stale-page";
import { playTap } from "@/lib/sound";
import { Switch } from "./ui/switch";

/** "Email me": on for new accounts, and one tap turns it off, anywhere it's offered. */
export function AlertsSwitch({ on: initial, title = "Email alerts", sub = "Requests, replies and offers, sent to your college email" }: { on: boolean; title?: string; sub?: string }) {
  const [on, setOn] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const change = (next: boolean) => {
    setOn(next); setError(null); playTap();
    start(async () => {
      const r = await setAlerts(next).catch((e) => ({ ok: false as const, error: isStalePage(e) ? STALE_PAGE : "That didn't save. Try again." }));
      if (!r.ok) { setOn(!next); setError(r.error ?? "That didn't save."); }
    });
  };
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="min-w-0">
        <span id="alerts-label" className="block text-[16px] font-semibold">{title}</span>
        <span className="block text-[14px] text-muted">{on ? "On. " : ""}{sub}</span>
        {error && <span role="alert" className="block text-[13px] font-medium text-negative">{error}</span>}
      </span>
      <Switch on={on} onChange={change} labelledBy="alerts-label" disabled={pending} />
    </div>
  );
}
