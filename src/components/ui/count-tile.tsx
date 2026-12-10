import Link from "next/link";
import { NumberRoll } from "./number-roll";

/** A count that filters the list below it. The selected one takes the accent's pale tint and a full-strength border. */
export function CountTile({ href, label, count, selected, className = "" }: { href: string; label: string; count: number; selected: boolean; className?: string }) {
  return (
    <Link
      href={href}
      aria-current={selected ? "page" : undefined}
      className={`flex min-w-28 flex-none flex-col justify-center gap-1 rounded-[var(--radius-card)] border px-4 py-3 transition-[background-color,border-color,transform] duration-200 ease-[var(--ease-out-expo)] motion-safe:active:scale-[0.97] sm:min-w-0 ${
        selected ? "border-accent bg-accent-soft text-accent-ink" : "border-border bg-surface hover:border-control motion-safe:hover:-translate-y-0.5"
      } ${className}`}
    >
      <span className={`text-[13px] ${selected ? "text-accent-ink" : "text-muted"}`}>{label}</span>
      <span className="num text-2xl leading-none font-bold tracking-[-0.02em]"><NumberRoll rollIn text={count.toLocaleString("en-IN")} /></span>
    </Link>
  );
}
