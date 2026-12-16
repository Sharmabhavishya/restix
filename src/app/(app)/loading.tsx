import { Handoff } from "@/components/handoff";

/**
 * Shown the instant someone moves between pages, while the server prepares the next one. It also
 * lets Next prefetch every page up to this point, so navigation feels immediate. Shaped like the
 * ticket list (title, search, filter chips, a grid of vertical tickets) so nothing jumps when the
 * page arrives. `.skeleton` pulses only without reduced motion.
 */
export default function Loading() {
  return (
    <Handoff skeleton><div aria-busy="true" aria-live="polite" className="w-full">
      <span className="sr-only">Loading…</span>
      <div className="mb-8 flex items-end justify-between gap-6">
        <div className="flex flex-col gap-3">
          <span className="skeleton h-10 w-56 rounded-[10px] sm:h-12 sm:w-72" />
          <span className="skeleton h-4 w-56 max-w-full rounded-full sm:w-96" />
        </div>
        <span className="skeleton hidden h-10 w-32 rounded-[var(--radius-control)] sm:block" />
      </div>
      <span className="skeleton mb-4 block h-13 w-full rounded-full" />
      <div className="mb-8 flex gap-2 overflow-hidden">
        {[24, 20, 28, 22].map((w, i) => <span key={i} className="skeleton h-11 flex-none rounded-full sm:h-9" style={{ width: `${w * 4}px` }} />)}
      </div>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} aria-hidden className="skeleton relative h-[300px] rounded-[20px]" style={{ animationDelay: `${i * 120}ms` }}>
            {/* Date block and title lines, then the tear line above the stub. */}
            <span className="absolute top-5 left-5 size-14 rounded-[12px] bg-surface/60" />
            <span className="absolute top-6 right-6 left-24 h-4 rounded-full bg-surface/60" />
            <span className="absolute top-12 left-24 h-3 w-24 rounded-full bg-surface/60" />
            <span className="absolute inset-x-5 bottom-[4.75rem] border-t-2 border-dashed border-surface/70" />
            <span className="absolute right-5 bottom-6 h-6 w-20 rounded-full bg-surface/60" />
          </div>
        ))}
      </div>
    </div></Handoff>
  );
}
