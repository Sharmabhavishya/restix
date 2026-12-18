import Link from "@/components/ui/link";
import type { Demand } from "@/server/wants";
import { formatPaise } from "@/lib/money";

/** A price most of the people who gave one would pay, with how many that is. Null with no prices given. */
export function demandLine(budgets: number[]): { pricePaise: number; people: number } | null {
  if (budgets.length === 0) return null;
  const pricePaise = budgets[Math.floor((budgets.length - 1) / 2)]; // highest first, so half or more would pay this
  return { pricePaise, people: budgets.filter((b) => b >= pricePaise).length };
}

/** What people want for this event, for anyone with a spare. Totals only. */
export function DemandPanel({ demand, sellHref }: { demand: Demand; sellHref: string }) {
  const line = demandLine(demand.budgets);
  return (
    <section aria-labelledby="demand-heading" className="rounded-[20px] bg-sticker p-5 text-sticker-ink">
      <h2 id="demand-heading" className="font-display text-[26px] leading-[1.02] font-extrabold tracking-[-0.035em]">{demand.people} {demand.people === 1 ? "person wants" : "people want"} {demand.tickets} {demand.tickets === 1 ? "ticket" : "tickets"}</h2>
      {line && <p className="mt-2 text-[15px] font-medium">{line.people} would pay {formatPaise(line.pricePaise)} or more.</p>}
      <Link href={sellHref} className="tap mt-3 inline-block text-[15px] font-semibold underline underline-offset-4">Got a spare? List it</Link>
    </section>
  );
}
