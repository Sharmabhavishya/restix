import Link from "@/components/ui/link";
import { CalendarPlus, ClipboardCheck, Flag, Gavel } from "lucide-react";
import { queueCounts } from "@/server/moderation";

const QUEUES = [
  { key: "reports", href: "/admin/reports", label: "Reports", icon: Flag },
  { key: "reviews", href: "/admin/reviews", label: "Listing checks", icon: ClipboardCheck },
  { key: "appeals", href: "/admin/appeals", label: "Appeals", icon: Gavel },
  { key: "events", href: "/admin/events", label: "Event requests", icon: CalendarPlus },
] as const;

/** Calm segmented strip for the four moderation queues. */
export async function QueueBar({ modId, at }: { modId: string; at: (typeof QUEUES)[number]["key"] }) {
  const c = await queueCounts(modId);
  const n = { reports: c.open + c.inReview, reviews: c.pendingListings, appeals: c.openAppeals, events: c.openSuggestions };
  return (
    <nav
      aria-label="Moderation queues"
      className="mb-6 grid grid-cols-2 overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface sm:grid-cols-4 sm:divide-x sm:divide-rule"
    >
      {QUEUES.map(({ key, href, label, icon: Icon }) => {
        const on = key === at;
        const count = n[key];
        return (
          <Link
            key={key}
            href={href}
            aria-current={on ? "page" : undefined}
            className={`flex min-h-14 items-center justify-between gap-2.5 px-4 py-3 text-sm transition-colors duration-150 ${
              on ? "bg-accent-soft font-semibold text-accent-ink" : "text-ink-soft hover:bg-raised hover:text-ink"
            }`}
          >
            <span className="flex min-w-0 items-center gap-2">
              <Icon className={`size-4 flex-none ${on ? "text-accent-strong" : "text-muted"}`} strokeWidth={1.75} aria-hidden />
              <span className="truncate">{label}</span>
            </span>
            <span
              className={`num flex-none rounded-full px-2 py-0.5 text-[12px] font-semibold ${
                count > 0
                  ? on
                    ? "bg-accent text-white"
                    : "bg-raised text-ink"
                  : "text-muted"
              }`}
            >
              {count}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
