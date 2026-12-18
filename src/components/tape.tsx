import { TapeTrack } from "./tape-track";

/** A running band of tape. `up` leans like a slash and runs left; `down` leans and runs the other way. */
export function Tape({ lines, lean, tone = "ink", className = "" }: { lines: string[]; lean: "up" | "down"; tone?: "ink" | "accent"; className?: string }) {
  const bg = tone === "ink" ? "bg-tape text-[light-dark(#ffffff,#111113)]" : "bg-accent text-white";
  return (
    <div aria-hidden className={`relative z-10 -mx-4 py-4 sm:py-5 ${lean === "up" ? "-rotate-[2.5deg]" : "rotate-[2.5deg]"} ${bg} ${className}`}>
      <TapeTrack className={`tape-track flex w-max ${bg} ${lean === "down" ? "tape-back" : ""}`}>
        {[0, 1].map((copy) => (
          <div key={copy} className="flex items-center">
            {lines.map((t) => (
              <span key={t} className="flex items-center font-display text-[clamp(1.25rem,2.6vw,2rem)] font-bold tracking-[-0.02em] whitespace-nowrap">
                <span className="px-6 sm:px-8">{t}</span>
                <span className={`size-3 rounded-full border-[3px] ${tone === "ink" ? "border-[#d9578f]" : "border-[#ffc2da]"}`} />
              </span>
            ))}
          </div>
        ))}
      </TapeTrack>
    </div>
  );
}
