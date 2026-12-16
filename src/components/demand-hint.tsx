"use client";

import { useEffect, useState } from "react";
import { demandAction } from "@/app/(app)/events/actions";
import { formatPaise, parseRupees } from "@/lib/money";
import type { Demand } from "@/server/wants";

/** Under the price: how many of the people looking would pay it. Totals only, and only when someone gave a price. */
export function DemandHint({ eventId, price }: { eventId: string; price: string }) {
  const [got, setGot] = useState<{ eventId: string; demand: Demand | null } | null>(null);
  useEffect(() => {
    let stale = false;
    demandAction(eventId).then((demand) => { if (!stale) setGot({ eventId, demand }); }).catch(() => {});
    return () => { stale = true; };
  }, [eventId]);
  const d = got?.eventId === eventId ? got.demand : null;
  if (!d || d.budgets.length === 0) return null;
  const paise = parseRupees(price || "");
  const yes = paise === null ? 0 : d.budgets.filter((b) => b >= paise).length;
  return (
    <p role="status" className="rounded-[12px] bg-sticker/30 px-3.5 py-2.5 text-[14px] font-medium">
      {paise === null
        ? `${d.budgets.length} ${d.budgets.length === 1 ? "person has" : "people have"} set a top price. The highest is ${formatPaise(d.budgets[0])}.`
        : yes > 0
          ? `${yes} ${yes === 1 ? "person" : "people"} looking would pay this.`
          : `Nobody looking would pay this yet. The highest is ${formatPaise(d.budgets[0])}.`}
    </p>
  );
}
