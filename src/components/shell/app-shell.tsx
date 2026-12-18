import type { ReactNode } from "react";
import { LogOut } from "lucide-react";
import type { Viewer } from "@/server/auth/viewer";
import { shellData, type NavCounts } from "@/server/nav-counts";
import { NextUp } from "./next-up";
import { signOut } from "@/app/auth/actions";
import { MobileBar, Sidebar, TabBar, type NavGroup } from "./nav";
import { Notice } from "../ui/bits";
import Link from "@/components/ui/link";
import { MomentHost } from "../moment";
import { SiteNotice } from "../site-notice";
import { SeenPages } from "../seen-pages";
import { VelocityTilt } from "../velocity-tilt";

function navFor(viewer: Viewer, counts: NavCounts, q: Awaited<ReturnType<typeof shellData>>["queues"]): NavGroup[] {
  const { pending, replies, offers } = counts;
  const waiting = pending + replies + offers;
  // One name for one place (the page, the success notes and the menu all say "Inquiries"); the
  // badge says how many things are waiting there.
  const inboxLabel = "Inquiries";
  const groups: NavGroup[] = [
    {
      items: [
        { href: "/tickets", label: "Find tickets", icon: "search" },
        { href: "/events", label: "Events", icon: "calendar" },
        { href: "/sell", label: "Sell a ticket", icon: "tag" },
        { href: "/selling", label: "My listings", icon: "list" },
        { href: "/inquiries", label: inboxLabel, icon: "inbox", count: waiting },
        { href: "/account", label: "Account", icon: "user" },
      ],
    },
  ];
  if (viewer.role && viewer.access === "ok") {
    groups.push({
      label: "Moderation",
      items: [
        { href: "/admin", label: "Dashboard", icon: "dash", exact: true },
        ...(viewer.platform ? [{ href: "/admin/control", label: "Control room", icon: "control" as const }] : []),
        { href: "/admin/reports", label: q?.open ? "Reports to review" : "Reports", icon: "flag", count: q ? q.open : 0 },
        { href: "/admin/reviews", label: q?.pendingListings ? "Listings to check" : "Listing checks", icon: "review", count: q?.pendingListings ?? 0 },
        { href: "/admin/appeals", label: q?.openAppeals ? "Appeals to decide" : "Appeals", icon: "gavel", count: q?.openAppeals ?? 0 },
        { href: "/admin/events", label: q?.openSuggestions ? "Event requests" : "Events", icon: "calendar", count: q?.openSuggestions ?? 0 },
        { href: "/admin/users", label: "Students", icon: "users" },
        { href: "/admin/audit", label: "Audit log", icon: "log" },
        ...(viewer.role === "admin"
          ? [{ href: "/admin/colleges", label: "College requests", icon: "college" as const }, { href: "/admin/team", label: "Team", icon: "team" as const }, { href: "/admin/analytics", label: "Analytics", icon: "chart" as const }]
          : []),
      ],
    });
  }
  return groups;
}

function UserFooter({ viewer }: { viewer: Viewer }) {
  return (
    <div className="flex items-center gap-3 px-1">
      <span aria-hidden className="flex size-8 flex-none items-center justify-center rounded-full bg-accent-soft text-sm font-semibold text-accent-ink">
        {viewer.displayName.slice(0, 1).toUpperCase()}
      </span>
      <div className="min-w-0 flex-1 leading-tight">
        <p className="truncate text-sm font-medium">{viewer.displayName}</p>
        <p className="truncate text-[12px] text-muted">{viewer.platform ? "Runs ResTix" : viewer.role ? (viewer.role === "admin" ? "Admin" : "Moderator") : "Student"}</p>
      </div>
      <form action={signOut}>
        <button className="flex size-9 items-center justify-center rounded-[var(--radius-control)] text-muted hover:bg-raised hover:text-ink" title="Sign out">
          <LogOut className="size-4" aria-hidden />
          <span className="sr-only">Sign out</span>
        </button>
      </form>
    </div>
  );
}

export async function AppShell({ viewer, children }: { viewer: Viewer; children: ReactNode }) {
  // Badge counts and the next event in one transaction (they used to be two).
  const moderates = Boolean(viewer.role) && viewer.access === "ok";
  const shell = await shellData(viewer.id, moderates).catch(() => ({ counts: { pending: 0, replies: 0, offers: 0 }, nextUp: null, queues: null }));
  const groups = navFor(viewer, shell.counts, shell.queues);
  const next = shell.nextUp;
  const scope = "student ticket exchange";
  const footer = (
    <div className="flex flex-col gap-4">
      {next && <NextUp event={next} />}
      <UserFooter viewer={viewer} />
      <p className="flex flex-wrap gap-x-3 px-1 text-[12px] text-muted">
        <Link href="/safety" className="tap hover:text-ink hover:underline">Staying safe</Link>
        <Link href="/privacy" className="tap hover:text-ink hover:underline">Privacy</Link>
        <Link href="/terms" className="tap hover:text-ink hover:underline">Terms</Link>
      </p>
    </div>
  );
  return (
    <div className="flex min-h-dvh">
      <a href="#main" className="sr-only z-50 rounded bg-surface px-3 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to content
      </a>
      <MomentHost />
      <SeenPages />
      <VelocityTilt />
      <Sidebar groups={groups} footer={footer} scope={scope} />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileBar groups={groups} footer={footer} scope={scope} />
        <SiteNotice />
        <main id="main" className="mx-auto w-full max-w-[1180px] flex-1 px-4 pt-6 pb-28 sm:px-8 md:pt-9 md:pb-16">
          {viewer.access === "restricted" && (
            <Notice tone="warning" className="mb-6" title="Your account is restricted">
              You can browse, but listing, contacting sellers and reporting are paused. {viewer.statusReason ? `Reason: ${viewer.statusReason}. ` : ""}
              <Link href="/account#appeal" className="font-medium underline">Appeal this decision</Link>
            </Notice>
          )}
          {children}
        </main>
        <TabBar waiting={shell.counts.pending + shell.counts.replies + shell.counts.offers} />
      </div>
    </div>
  );
}
