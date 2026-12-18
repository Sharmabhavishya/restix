import Link from "@/components/ui/link";
import { CalendarPlus, ClipboardCheck, Flag, Gavel } from "lucide-react";
import { queueCounts } from "@/server/moderation";

const QUEUES = [
  { key: "reports", href: "/admin/reports", label: "Reports", icon: Flag },
  { key: "reviews", href: "/admin/reviews", label: "Listing checks", icon: ClipboardCheck },
  { key: "appeals", href: "/admin/appeals", label: "Appeals", icon: Gavel },
  { key: "events", href: "/admin/events", label: "Event requests", icon: CalendarPlus },
] as const;

/** The four queues side by side with what's waiting in each, so a moderator works through them without going back. */
export async function QueueBar({ modId, at }: { modId: string; at: (typeof QUEUES)[number]["key"] }) {
  const c = await queueCounts(modId);
  const n = { reports: c.open + c.inReview, reviews: c.pendingListings, appeals: c.openAppeals, events: c.openSuggestions };
  return (
    <nav aria-label="Moderation queues" className="mb-7 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
      {QUEUES.map(({ key, href, label, icon: Icon }) => {
        const on = key === at; const count = n[key];
        return (
          <Link key={key} href={href} aria-current={on ? "page" : undefined}
            className={`flex min-h-[4.75rem] items-center gap-3 rounded-[18px] border p-3.5 transition-[border-color,transform] duration-200 motion-safe:active:scale-[0.98] ${on ? "border-accent bg-accent-soft" : "border-border bg-surface hover:border-control-hover"}`}>
            <span aria-hidden className={`grid size-11 flex-none place-items-center rounded-[12px] ${count > 0 ? "bg-accent text-white" : "bg-raised text-muted"}`}><Icon className="size-5" /></span>
            <span className="min-w-0 leading-tight">
              <span className={`num block font-display text-[24px] leading-none font-extrabold tracking-[-0.03em] ${count ? "" : "text-muted"}`}>{count}</span>
              <span className="mt-1 block text-[13px] font-medium text-ink-soft">{label}</span>
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
