import { formatPaise } from "@/lib/money";

/** Where this price sits between the cheapest and dearest for the same event, with face value marked. Real listings only. */
export function PriceLook({ pricePaise, facePaise, others }: { pricePaise: number; facePaise: number | null; others: number[] }) {
  const all = [pricePaise, ...others, ...(facePaise ? [facePaise] : [])];
  const lo = Math.min(...all), hi = Math.max(...all);
  if (hi === lo) return null;
  const at = (v: number) => `${4 + ((v - lo) / (hi - lo)) * 92}%`;
  // Colour means "against face value": yellow sits on it, green is under, red is over.
  const f = facePaise ? 4 + ((facePaise - lo) / (hi - lo)) * 92 : null;
  const bar = f === null ? "linear-gradient(90deg,#22c55e,#a3e635 35%,#fbbf24 65%,#f87171)" : `linear-gradient(90deg,#22c55e 0%,#a3e635 ${f * 0.6}%,#fbbf24 ${f}%,#f87171 ${Math.max(100, f + 25)}%)`;
  const cheaper = others.filter((o) => o < pricePaise).length;
  const says = others.length === 0
    ? pricePaise < (facePaise ?? 0) ? "Below face value" : "Above face value"
    : cheaper === 0 ? (others.some((o) => o === pricePaise) ? "Joint cheapest up right now" : "The cheapest up right now") : `${cheaper} ${cheaper === 1 ? "ticket is" : "tickets are"} cheaper right now`;
  return (
    <section aria-labelledby="look-heading" className="rounded-[22px] border border-border bg-surface p-5 sm:p-6">
      <h2 id="look-heading" className="font-display text-[24px] leading-tight font-extrabold tracking-[-0.03em]">is it a good price?</h2>
      <p className="mt-1 text-[15px] text-ink-soft">{says}.</p>
      <div aria-hidden className="relative mt-12 mb-9 h-2.5 rounded-full" style={{ backgroundImage: bar }}>
        {others.map((o, i) => <span key={i} className="absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/45" style={{ left: at(o) }} />)}
        {facePaise && <span className="absolute top-4 -translate-x-1/2 text-center text-[12px] leading-tight whitespace-nowrap text-muted" style={{ left: `clamp(2.4rem, ${at(facePaise)}, calc(100% - 2.4rem))` }}>face value<br />{formatPaise(facePaise)}</span>}
        <span className="price-pin absolute top-1/2 size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-[5px] border-ink bg-surface" style={{ left: at(pricePaise) }} />
        <span className="num absolute bottom-6 -translate-x-1/2 rounded-full bg-ink px-2.5 py-1 text-[13px] font-bold whitespace-nowrap text-ground" style={{ left: `clamp(2rem, ${at(pricePaise)}, calc(100% - 2rem))` }}>{formatPaise(pricePaise)}</span>
      </div>
      <p className="sr-only">This ticket is {formatPaise(pricePaise)}. {others.length > 0 && `Others go from ${formatPaise(Math.min(...others))} to ${formatPaise(Math.max(...others))}.`} {facePaise ? `Face value is ${formatPaise(facePaise)}.` : ""}</p>
    </section>
  );
}
