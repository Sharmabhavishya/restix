import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { ArrowRight, CalendarPlus, CheckCircle2, Download, Flag, Handshake, Inbox, Tag, UserPlus } from "lucide-react";
import { requireModerator } from "@/server/auth/viewer";
import { dashboard } from "@/server/admin";
import { recentAudit } from "@/server/moderation";
import { relativeTime } from "@/lib/format";
import { Notice, PageTitle, Panel } from "@/components/ui/bits";
import { NumberRoll } from "@/components/ui/number-roll";

export const metadata: Metadata = { title: "Dashboard" };

const FEED = {
  student: [UserPlus, "Joined:"], listing: [Tag, "Listed:"], request: [Inbox, "Asked for:"], report: [Flag, "Reported:"], handover: [Handshake, "Handed over:"],
} as const;

export default async function DashboardPage({ searchParams }: PageProps<"/admin">) {
  const sp = await searchParams;
  const mod = await requireModerator();
  const admin = mod.role === "admin";
  const platform = mod.platform;
  const [d, audit] = await Promise.all([dashboard(mod.id), recentAudit(mod.id, 6)]);
  const a = d.attention;
  const n = d.numbers;

  const attention: { label: string; count: number; href?: string; hint: string }[] = [
    { label: "Reports to review", count: a.openReports + a.inReview, href: "/admin/reports", hint: a.inReview ? `${a.inReview} already in review` : "Suspected scams, fakes, harassment" },
    { label: "Appeals to decide", count: a.openAppeals, href: "/admin/appeals", hint: "Students asking for a second look" },
    { label: "Listings to check", count: a.pendingListings, href: "/admin/reviews", hint: "Waiting on an event's resale rule" },
    { label: "Event requests", count: a.openSuggestions, href: "/admin/events", hint: "Students asking to add an event" },
    ...(platform ? [{ label: "College requests", count: a.collegeRequests, href: "/admin/colleges", hint: "Students requesting ResTix at their college" }] : []),
    { label: "Events on hold", count: a.unknownPolicy, href: "/admin/events", hint: "Upcoming, with no resale rule set" },
    { label: "Disputed handovers", count: a.disputes, href: platform ? "/admin/deals?status=disputed" : undefined, hint: "Marked disputed in the last 30 days" },
  ];
  const waiting = attention.filter((x) => x.count > 0);
  const totalWaiting = waiting.reduce((s, x) => s + x.count, 0);

  const stats: { label: string; value: number; note?: string }[] = [
    { label: "Students", value: n.users, note: n.newUsers ? `+${n.newUsers} this week` : "none new this week" },
    { label: "Live listings", value: n.liveListings, note: `${n.liveTickets} ${n.liveTickets === 1 ? "ticket" : "tickets"} up` },
    { label: "Upcoming events", value: n.upcomingEvents },
    { label: "Requests (7d)", value: n.requests },
    { label: "Accepted (7d)", value: n.accepted },
    { label: "Handovers (7d)", value: n.handovers, note: "confirmed" },
  ];

  return (
    <>
      <PageTitle
        title="Dashboard"
        sub={platform ? "Overview across all campuses." : "Overview for your campus."}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/events/new"
              className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] border border-control bg-surface px-3.5 text-sm font-medium text-ink hover:bg-raised"
            >
              <CalendarPlus className="size-4" aria-hidden /> Add event
            </Link>
            {admin && (
              <a
                href="/api/admin/export"
                className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] bg-primary px-4 text-sm font-medium text-on-primary hover:opacity-90"
              >
                <Download className="size-4" aria-hidden /> Export accounts
              </a>
            )}
          </div>
        }
      />
      {sp.notice === "admins-only" && <Notice tone="warning" className="mb-5">That page is restricted to the platform owner.</Notice>}

      {/* Needs attention: calm flat surface, clear hierarchy, no gradients or competing loud blocks. */}
      <Panel className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-5 py-4">
          <div className="flex items-center gap-2.5">
            {totalWaiting === 0 && <CheckCircle2 className="size-5 text-positive" aria-hidden />}
            <h2 id="attention-heading" className="text-[16px] font-semibold">
              {totalWaiting ? `${totalWaiting} ${totalWaiting === 1 ? "item needs" : "items need"} attention` : "All queues clear"}
            </h2>
          </div>
          {waiting[0]?.href && (
            <Link href={waiting[0].href} className="text-[13px] font-medium text-accent-strong hover:underline">
              Open {waiting[0].label.toLowerCase()} →
            </Link>
          )}
        </div>
        {waiting.length === 0 ? (
          <p className="px-5 py-4 text-sm text-muted">No open reports, appeals, listing checks, or requests waiting right now.</p>
        ) : (
          <ul className="grid divide-y divide-rule sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-3">
            {waiting.map((x) => {
              const content = (
                <>
                  <span className="num min-w-10 font-display text-[26px] leading-none font-extrabold tracking-[-0.03em] text-accent-strong">
                    {x.count}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-semibold text-ink">{x.label}</span>
                    <span className="block truncate text-[12.5px] text-muted">{x.hint}</span>
                  </span>
                  {x.href && <ArrowRight className="size-4 flex-none text-muted transition-transform motion-safe:group-hover:translate-x-0.5" aria-hidden />}
                </>
              );
              return (
                <li key={x.label} className="border-b border-rule last:border-b-0 sm:border-r sm:last:border-r-0">
                  {x.href ? (
                    <Link href={x.href} className="group flex min-h-18 items-center gap-3.5 px-5 py-3.5 hover:bg-raised">
                      {content}
                    </Link>
                  ) : (
                    <div className="flex min-h-18 items-center gap-3.5 px-5 py-3.5">{content}</div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      {/* Unified KPI strip */}
      <section aria-labelledby="numbers-heading" className="mt-6">
        <h2 id="numbers-heading" className="sr-only">ResTix right now</h2>
        <Panel className="grid grid-cols-2 divide-y divide-rule sm:grid-cols-3 xl:grid-cols-6 xl:divide-x xl:divide-y-0">
          {stats.map((s) => (
            <div key={s.label} className="p-4 sm:p-5">
              <p className="text-[12.5px] text-muted">{s.label}</p>
              <p className="num mt-1 text-[24px] leading-tight font-bold"><NumberRoll rollIn text={s.value.toLocaleString("en-IN")} /></p>
              {s.note && <p className="mt-0.5 text-[12px] text-muted">{s.note}</p>}
            </div>
          ))}
        </Panel>
        {n.restricted > 0 && (
          <p className="mt-2.5 text-[13px] text-muted">
            {n.restricted} {n.restricted === 1 ? "account is" : "accounts are"} restricted or suspended.{" "}
            <Link href="/admin/users" className="underline underline-offset-4 hover:text-ink">Review accounts</Link>
          </p>
        )}
      </section>

      {/* Balanced 2-column activity + recent records */}
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <Panel className="p-5">
          <h2 className="text-[15px] font-semibold">Recent activity</h2>
          {d.feed.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No recorded activity yet.</p>
          ) : (
            <ul className="mt-4 flex flex-col">
              {d.feed.map((f, i) => {
                const [Icon, says] = FEED[f.kind];
                return (
                  <li key={`${f.kind}-${i}`} className="relative flex gap-3.5 pb-4 last:pb-0 not-last:before:absolute not-last:before:top-8 not-last:before:bottom-0 not-last:before:left-[15px] not-last:before:w-px not-last:before:bg-border">
                    <span aria-hidden className={`grid size-8 flex-none place-items-center rounded-full ${f.kind === "report" ? "bg-negative-soft text-negative-ink" : "bg-raised text-nav"}`}>
                      <Icon className="size-3.5" />
                    </span>
                    <span className="min-w-0 pt-0.5">
                      <span className="block truncate text-[14px]"><span className="font-medium">{says}</span> {f.what}</span>
                      <span className="block text-[12px] text-muted">{relativeTime(f.at)}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <div className="flex flex-col gap-6">
          <Panel className="p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-[15px] font-semibold">Newest students</h2>
              <Link href="/admin/users" className="text-[13px] text-muted underline-offset-4 hover:text-ink hover:underline">All {n.users}</Link>
            </div>
            <ul className="mt-3 flex flex-col divide-y divide-rule">
              {d.newest.map((u) => (
                <li key={u.id} className="flex items-baseline justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <span className="min-w-0">
                    <Link href={`/admin/users/${u.id}`} className="block truncate text-[14px] font-medium underline-offset-4 hover:underline">{u.displayName}</Link>
                    <span className="block truncate text-[12px] text-muted">{u.email}</span>
                  </span>
                  <span className="flex-none text-[12px] text-muted">{relativeTime(u.createdAt)}</span>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel className="p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-[15px] font-semibold">Latest moderation</h2>
              <Link href="/admin/audit" className="text-[13px] text-muted underline-offset-4 hover:text-ink hover:underline">Audit log</Link>
            </div>
            {audit.length === 0 ? (
              <p className="mt-3 text-[13px] text-muted">No moderation actions yet.</p>
            ) : (
              <ul className="mt-3 flex flex-col divide-y divide-rule">
                {audit.map((r) => (
                  <li key={r.id} className="py-2.5 first:pt-0 last:pb-0">
                    <p className="text-[14px]">
                      <span className="font-medium">{r.actorName ?? "deleted account"}</span> · {r.action.replace(/_/g, " ")}
                    </p>
                    <p className="truncate text-[12px] text-muted">{relativeTime(r.createdAt)} · {r.reason}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
