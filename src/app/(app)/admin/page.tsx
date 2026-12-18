import type { Metadata } from "next";
import Link from "@/components/ui/link";
import Image from "next/image";
import { ArrowRight, BarChart3, CalendarPlus, Download, Flag, GraduationCap, Handshake, Inbox, Mail, ScrollText, Tag, UserPlus, Users } from "lucide-react";
import crowd from "@/assets/photos/own-co2-jets-wide.jpg";
import { alertStatus } from "@/server/alerts";
import { TestAlert } from "./test-alert";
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
  const [d, audit, mail] = await Promise.all([dashboard(mod.id), recentAudit(mod.id, 6), admin ? alertStatus() : null]);
  const a = d.attention;
  const n = d.numbers;

  // What's waiting on the team, most pressing first. Zero means nothing to do there.
  const attention: { label: string; count: number; href?: string; hint: string }[] = [
    { label: "Reports to review", count: a.openReports + a.inReview, href: "/admin/reports", hint: a.inReview ? `${a.inReview} already in review` : "Suspected scams, fakes, harassment" },
    { label: "Appeals to decide", count: a.openAppeals, href: "/admin/appeals", hint: "Students asking for a second look" },
    { label: "Listings to check", count: a.pendingListings, href: "/admin/reviews", hint: "Waiting on an event's resale rule" },
    { label: "Event requests", count: a.openSuggestions, href: "/admin/events", hint: "Students asking you to add an event" },
    ...(admin ? [{ label: "College requests", count: a.collegeRequests, href: "/admin/colleges", hint: "Students who want ResTix at their college" }] : []),
    { label: "Events on hold", count: a.unknownPolicy, href: "/admin/events", hint: "Upcoming, with no resale rule set" },
    { label: "Disputed handovers", count: a.disputes, hint: "Marked disputed in the last 30 days" },
  ];
  const waiting = attention.filter((x) => x.count > 0);
  const totalWaiting = waiting.reduce((s, x) => s + x.count, 0);

  const stats: { label: string; value: number; note?: string }[] = [
    { label: "Students", value: n.users, note: n.newUsers ? `+${n.newUsers} this week` : "none new this week" },
    { label: "Live listings", value: n.liveListings, note: `${n.liveTickets} ${n.liveTickets === 1 ? "ticket" : "tickets"} up` },
    { label: "Upcoming events", value: n.upcomingEvents },
    { label: "Requests this week", value: n.requests },
    { label: "Deals accepted this week", value: n.accepted },
    { label: "Handovers this week", value: n.handovers, note: "confirmed completed" },
  ];

  const actions = [
    { href: "/admin/users", label: "All students", icon: Users },
    { href: "/admin/events/new", label: "Add an event", icon: CalendarPlus },
    ...(admin ? [{ href: "/admin/colleges", label: "College requests", icon: GraduationCap }] : []),
    ...(admin ? [{ href: "/admin/team", label: "Manage the team", icon: Users }] : []),
    ...(admin ? [{ href: "/admin/analytics", label: "Analytics", icon: BarChart3 }] : []),
    { href: "/admin/audit", label: "Audit log", icon: ScrollText },
  ];

  return (
    <>
      <PageTitle
        title="Dashboard"
        sub={`hey ${mod.displayName.split(/\s+/)[0]}. here's ${mod.platform ? "every campus" : "your campus"}.`}
        actions={admin ? (
          // A plain link: the file downloads, and the download is logged.
          <a href="/api/admin/export" className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] bg-primary px-4 text-sm font-medium text-on-primary hover:opacity-90">
            <Download className="size-4" aria-hidden /> Export accounts
          </a>
        ) : undefined}
      />
      {sp.notice === "admins-only" && <Notice tone="warning" className="mb-5">That page is for the admin only.</Notice>}

      {/* What needs a decision comes first and loudest; nothing else on the page is this colour. */}
      <section aria-labelledby="attention-heading" className="relative isolate overflow-hidden rounded-[28px] bg-[#1a0a12] p-5 text-white sm:p-8">
        <Image src={crowd} alt="" placeholder="blur" sizes="1180px" className="absolute inset-0 -z-20 size-full origin-top-left scale-[1.3] object-cover" />
        <span aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(100deg,rgb(20_5_13/0.95),rgb(80_18_46/0.82))]" />
        <h2 id="attention-heading" className="max-w-[16ch] font-display text-[clamp(2.1rem,5vw,3.75rem)] leading-[0.94] font-extrabold tracking-[-0.045em]">
          {totalWaiting ? `${totalWaiting} ${totalWaiting === 1 ? "thing needs" : "things need"} you.` : "all clear."}
        </h2>
        {waiting.length === 0 ? (
          <p className="mt-3 text-[16px] text-white/80">No open reports, appeals, checks or requests. Go touch grass.</p>
        ) : (
          <ul className="rise-list mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {waiting.map((x) => {
              const body = (
                <>
                  <span className="num w-14 flex-none border-r-2 border-dashed border-border pr-3 text-center font-display text-[34px] leading-none font-extrabold tracking-[-0.04em] text-accent-strong">{x.count}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] leading-snug font-semibold">{x.label}</span>
                    <span className="block text-[13px] leading-snug text-muted">{x.hint}</span>
                  </span>
                  {x.href && <ArrowRight className="size-4 flex-none text-muted transition-transform motion-safe:group-hover:translate-x-1" aria-hidden />}
                </>
              );
              const cls = "flex h-full min-h-20 items-center gap-3.5 rounded-[18px] bg-surface p-4 text-ink";
              return <li key={x.label}>{x.href ? <Link href={x.href} className={`group ${cls} transition-transform duration-200 motion-safe:hover:-translate-y-0.5 motion-safe:active:scale-[0.98]`}>{body}</Link> : <div className={cls}>{body}</div>}</li>;
            })}
          </ul>
        )}
      </section>

      {mail && (
        <section aria-label="Email alerts" className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-[20px] border border-border bg-surface px-5 py-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <span aria-hidden className={`grid size-11 flex-none place-items-center rounded-[12px] ${mail.on && mail.adminOn && !mail.failedToday ? "bg-positive-soft text-positive-ink" : "bg-notice-soft text-notice-ink"}`}><Mail className="size-5" /></span>
            <div className="min-w-0 text-[15px]">
              <p className="font-semibold">{!mail.on ? "Email alerts are off" : !mail.adminOn ? "Student alerts are on, yours aren't" : mail.failedToday ? `${mail.failedToday} ${mail.failedToday === 1 ? "email" : "emails"} failed today` : "Email alerts are on"}</p>
              <p className="text-[14px] text-muted [overflow-wrap:anywhere]">
                {!mail.on ? "Add a Gmail address and its app password to switch them on. Steps are in docs/DEPLOYMENT.md." : !mail.adminOn ? "Set ADMIN_ALERT_EMAIL to get reports and requests by email." : mail.lastError ?? `${mail.sentToday} of ${mail.cap} sent in the last day · ${mail.subscribers} ${mail.subscribers === 1 ? "student has" : "students have"} them on`}
              </p>
            </div>
          </div>
          {mail.on && mail.adminOn && <TestAlert />}
        </section>
      )}

      <section aria-labelledby="numbers-heading" className="mt-8">
        <h2 id="numbers-heading" className="mb-3 text-lg font-semibold">ResTix right now</h2>
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {stats.map((s) => (
            <li key={s.label} className="rounded-[var(--radius-card)] border border-border bg-surface p-4">
              <p className="text-[13px] text-muted">{s.label}</p>
              <p className="num mt-1 text-[26px] leading-tight font-bold"><NumberRoll rollIn text={s.value.toLocaleString("en-IN")} /></p>
              {s.note && <p className="text-[12px] text-muted">{s.note}</p>}
            </li>
          ))}
        </ul>
        {n.restricted > 0 && (
          <p className="mt-3 text-[13px] text-muted">
            {n.restricted} {n.restricted === 1 ? "account is" : "accounts are"} restricted or suspended. <Link href="/admin/users" className="underline">See accounts</Link>
          </p>
        )}
      </section>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-3">
        <Panel className="p-5 lg:row-span-2">
          <h2 className="text-[15px] font-semibold">What&apos;s happening</h2>
          {d.feed.length === 0 ? <p className="mt-3 text-[14px] text-muted">Quiet so far.</p> : (
            <ul className="mt-4 flex flex-col">
              {d.feed.map((f, i) => {
                const [Icon, says] = FEED[f.kind];
                return (
                  <li key={`${f.kind}-${i}`} className="relative flex gap-3.5 pb-4 last:pb-0 not-last:before:absolute not-last:before:top-9 not-last:before:bottom-0 not-last:before:left-[17px] not-last:before:w-px not-last:before:bg-border">
                    <span aria-hidden className={`grid size-9 flex-none place-items-center rounded-full ${f.kind === "report" ? "bg-negative-soft text-negative-ink" : "bg-raised text-nav"}`}><Icon className="size-4" /></span>
                    <span className="min-w-0 pt-0.5">
                      <span className="block truncate text-[14px]"><span className="font-semibold">{says}</span> {f.what}</span>
                      <span className="block text-[12px] text-muted">{relativeTime(f.at)}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel className="p-5">
          <h2 className="text-[15px] font-semibold">Quick actions</h2>
          <ul className="mt-3 flex flex-col gap-1">
            {actions.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link href={href} className="flex min-h-11 items-center gap-3 rounded-[var(--radius-control)] px-2 hover:bg-raised">
                  <Icon className="size-4 text-accent-strong" aria-hidden /> {label}
                </Link>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel className="p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[15px] font-semibold">Newest students</h2>
            <Link href="/admin/users" className="tap -mx-2 px-2 text-[13px] underline">All {n.users}</Link>
          </div>
          <ul className="mt-3 flex flex-col divide-y divide-rule">
            {d.newest.map((u) => (
              <li key={u.id} className="flex items-baseline justify-between gap-3 py-2.5 first:pt-0">
                <span className="min-w-0">
                  <Link href={`/admin/users/${u.id}`} className="block truncate font-medium underline-offset-4 hover:underline">{u.displayName}</Link>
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
            <Link href="/admin/audit" className="tap -mx-2 px-2 text-[13px] underline">All</Link>
          </div>
          {audit.length === 0 ? (
            <p className="mt-3 text-[13px] text-muted">No actions yet.</p>
          ) : (
            <ul className="mt-3 flex flex-col divide-y divide-rule">
              {audit.map((r) => (
                <li key={r.id} className="py-2.5 first:pt-0">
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
    </>
  );
}
