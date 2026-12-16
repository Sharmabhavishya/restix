"use client";

/** Where you are in a step-by-step form. Steps already reached can be tapped to go back to. */
export function StepBar({ labels, at, reached, onGo }: { labels: readonly string[]; at: number; reached: number; onGo: (i: number) => void }) {
  return (
    <ol aria-label="Steps" className="flex gap-1.5">
      {labels.map((l, i) => (
        <li key={l} className="min-w-0 flex-1">
          <button type="button" disabled={i > reached} aria-current={i === at ? "step" : undefined} onClick={() => onGo(i)} className="group block w-full py-2 text-left disabled:cursor-default">
            <span className="relative block h-1.5 overflow-hidden rounded-full bg-active"><span className={`step-fill absolute inset-0 rounded-full ${i === at ? "bg-accent" : "bg-positive"}`} style={{ transform: `scaleX(${i <= at || i <= reached ? 1 : 0})` }} /></span>
            <span className={`mt-1.5 hidden truncate text-[12px] font-medium sm:block ${i === at ? "text-ink" : "text-muted"} ${i <= reached ? "group-hover:text-ink" : ""}`}>{l}</span>
            <span className="sr-only sm:hidden">{l}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}
