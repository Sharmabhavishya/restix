import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { requireModerator } from "@/server/auth/viewer";
import { queueCounts, reportQueue, type ReportStatus } from "@/server/moderation";
import { REPORT_REASONS } from "@/lib/validation";
import { formatPaise } from "@/lib/money";
import { relativeTime } from "@/lib/format";
import { QueueBar } from "../queue-bar";
import { Glide } from "@/components/ui/glide";
import { EmptyState, PageTitle, Pill, type Tone } from "@/components/ui/bits";

export const metadata: Metadata = { title: "Reports" };

const PRIORITY_TONE: Record<string, Tone> = { urgent: "negative", high: "negative", normal: "warning", low: "neutral" };
const TABS: { key: ReportStatus | "active"; label: string }[] = [
  { key: "active", label: "Needs attention" },
  { key: "resolved", label: "Resolved" },
  { key: "dismissed", label: "Dismissed" },
];

export default async function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  const sp = await searchParams;
  const mod = await requireModerator();
  const tab = TABS.find((t) => t.key === sp.status)?.key ?? "active";
  const [rows, counts] = await Promise.all([reportQueue(mod.id, tab), queueCounts(mod.id)]);
  // Several reports on one listing or account show as one row: the most urgent first, the rest counted.
  const seen = new Map<string, number>();
  const shown = rows.filter((r) => {
    if (tab !== "active") return true;
    const key = r.listingId ?? r.reportedUserId ?? r.id;
    seen.set(key, (seen.get(key) ?? 0) + 1);
    return seen.get(key) === 1;
  });
  const oldest = tab === "active" && rows.length ? rows.reduce((a, b) => (a.createdAt < b.createdAt ? a : b)) : null;

  return (
    <>
      <PageTitle
        title="Reports"
        sub={
          tab === "active"
            ? counts.open + counts.inReview === 0
              ? "Queue's clear."
              : `${counts.open} new, ${counts.inReview} in review${oldest ? `. Oldest waiting since ${relativeTime(oldest.createdAt)}.` : "."}`
            : "Closed reports, newest first."
        }
      />
      <QueueBar modId={mod.id} at="reports" />
      <Glide pill="border-b-2 border-accent" role="tablist" className="mb-5 flex gap-1 border-b border-border">
        {TABS.map((t) => (
          <Link
            key={t.key}
            role="tab"
            aria-selected={t.key === tab}
            href={t.key === "active" ? "/admin/reports" : `/admin/reports?status=${t.key}`}
            className={`-mb-px border-b-2 px-3 py-2.5 text-sm ${t.key === tab ? "border-accent font-medium" : "border-transparent text-muted hover:text-ink"}`}
          >
            {t.label}
          </Link>
        ))}
      </Glide>

      {rows.length === 0 ? (
        <>
          <EmptyState title={tab === "active" ? "no reports to review" : "nothing here yet"}>
            {tab === "active" ? "New reports land here, highest priority first." : undefined}
          </EmptyState>
        </>
      ) : (
          <ul className="rise-list flex flex-col gap-3">
            {shown.map((r) => {
              const snap = r.targetSnapshot as Record<string, string | number | undefined>;
              return (
                <li key={r.id}>
                  <Link href={`/admin/reports/${r.id}`} className={`group flex flex-col gap-2 rounded-[18px] border border-l-[6px] bg-surface py-4 pr-5 pl-4 transition-[border-color,transform] duration-200 hover:border-control-hover motion-safe:hover:-translate-y-0.5 sm:flex-row sm:items-center sm:gap-5 ${r.priority === "urgent" || r.priority === "high" ? "border-border border-l-negative" : r.priority === "normal" ? "border-border border-l-notice-line" : "border-border border-l-control"}`}>
                    <div className="flex flex-none items-center gap-2 sm:w-44">
                      <Pill tone={PRIORITY_TONE[r.priority]}>{r.priority[0].toUpperCase() + r.priority.slice(1)}</Pill>
                      {r.status === "in_review" && <Pill tone="accent">In review</Pill>}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[17px] leading-snug font-semibold">{REPORT_REASONS[r.reason]}</p>
                      <p className="mt-0.5 line-clamp-2 text-[14px] text-muted">
                        {snap.event ? `${snap.event} · ${snap.ticketType ?? ""} · ${typeof snap.askingPricePaise === "number" ? formatPaise(snap.askingPricePaise) : ""} · ` : ""}
                        {r.reportedUserName ? `seller ${r.reportedUserName}` : snap.userName ? `account ${snap.userName}` : ""}
                        {r.details ? ` · “${r.details.slice(0, 80)}${r.details.length > 80 ? "…" : ""}”` : ""}
                      </p>
                    </div>
                    <div className="flex flex-none items-center gap-3 text-[13px] text-muted sm:justify-end">
                      {r.reportsOnTarget > 1 && <span className="font-medium text-negative">{r.reportsOnTarget} open reports on this</span>}
                      <span>{relativeTime(r.createdAt)}</span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
      )}
    </>
  );
}
