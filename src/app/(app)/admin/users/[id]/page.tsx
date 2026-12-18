import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "@/components/ui/link";
import { notFound } from "next/navigation";
import { requireModerator } from "@/server/auth/viewer";
import { person, type PersonListing } from "@/server/admin";
import { REPORT_REASONS } from "@/lib/validation";
import { formatDateTime, formatLongDate, relativeTime } from "@/lib/format";
import { formatPaise, paiseToInput } from "@/lib/money";
import { ModForm, type ModOp } from "../../mod-form";
import { roleOps, statusOps } from "../ops";
import { DeletePerson } from "./delete-person";
import { EditListing, EditStudent, OwnerDecision } from "./owner-forms";
import { everyCollege } from "@/server/owner";
import { StatusPill } from "@/components/listing-bits";
import { KeyValue, Notice, PageTitle, Panel, PanelHeader, Pill } from "@/components/ui/bits";

export const metadata: Metadata = { title: "Student" };

const listingOps = (l: PersonListing): ModOp[] =>
  l.status === "removed" ? [{ op: "listing:restore", label: "Restore" }]
    : l.status === "pending_review" ? [{ op: "listing:approve", label: "Approve", tone: "primary" }, { op: "listing:reject", label: "Reject", tone: "danger" }]
      : [...(["active", "paused"].includes(l.status) ? [{ op: "listing:hide", label: "Hide" } as ModOp] : []), { op: "listing:remove", label: "Remove", tone: "danger" }];

/** A panel of rows, or one line saying there are none. */
function Section({ title, count, none, children }: { title: string; count: number; none: string; children: ReactNode }) {
  return (
    <Panel>
      <PanelHeader title={count ? `${title} (${count === 50 ? "latest 50" : count})` : title} />
      <div className="px-5 pb-5">{count ? <ul className="flex flex-col divide-y divide-rule">{children}</ul> : <p className="text-sm text-muted">{none}</p>}</div>
    </Panel>
  );
}

/** Everything one account did, and everything that can be done about it. */
export default async function PersonPage({ params }: PageProps<"/admin/users/[id]">) {
  const { id } = await params;
  const mod = await requireModerator();
  const p = /^[0-9a-f-]{36}$/i.test(id) ? await person(mod.id, id) : null;
  if (!p) notFound();
  const me = p.id === mod.id;
  const colleges = mod.platform && !p.platform ? await everyCollege() : [];
  const status = me ? [] : statusOps(p, mod);
  const roles = me ? [] : roleOps(p, mod);

  return (
    <>
      <nav aria-label="Breadcrumb" className="[&_a]:tap mb-4 text-sm text-muted"><Link href="/admin/users" className="hover:text-ink">Students</Link></nav>
      <PageTitle title={p.displayName} sub={`${p.college} · joined ${formatLongDate(p.createdAt)}`} />
      <div className="mb-5 flex flex-wrap gap-2">
        {p.status !== "active" && <Pill tone="negative">{p.status}</Pill>}
        {p.platform ? <Pill tone="accent">runs ResTix</Pill> : p.role && <Pill tone="accent">{p.role}</Pill>}
        {!p.finishedJoining && <Pill tone="warning">hasn&apos;t finished joining</Pill>}
        {p.closedAt && <Pill tone="neutral">closed it {formatLongDate(p.closedAt)}</Pill>}
      </div>
      {p.statusReason && p.status !== "active" && <Notice tone="warning" className="mb-5" title={`Why they're ${p.status}`}>{p.statusReason}</Notice>}

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-5">
          <Section title="Tickets they put up" count={p.listings.length} none="Nothing yet.">
            {p.listings.map((l) => (
              <li key={l.id} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                  <Link href={`/listings/${l.id}`} className="min-w-0 font-medium underline-offset-4 hover:underline">{l.event}</Link>
                  <StatusPill status={l.status} />
                </div>
                <p className="mt-0.5 text-[13px] text-muted"><span className="num">{l.quantity} × {l.type} · {formatPaise(l.askingPricePaise)}</span> · {relativeTime(l.createdAt)}</p>
                {(!me || mod.platform) && (
                  <details className="mt-1">
                    <summary className="tap w-fit cursor-pointer list-none text-[14px] font-medium text-accent-strong underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">Actions</summary>
                    <div className="mt-3 flex flex-col gap-6">
                      <ModForm hidden={{ listingId: l.id }} compact ops={listingOps(l)} placeholder="Shown to the seller" />
                      {mod.platform && (
                        <div className="grid gap-6 border-t border-rule pt-5 sm:grid-cols-2">
                          {["active", "paused", "pending_review", "draft"].includes(l.status) && <EditListing listingId={l.id} price={paiseToInput(l.askingPricePaise)} quantity={l.quantity} />}
                          <OwnerDecision target={l.id} op="delete-listing" label="Hold to delete for good" />
                        </div>
                      )}
                    </div>
                  </details>
                )}
              </li>
            ))}
          </Section>

          <Section title="Requests and deals" count={p.deals.length} none="No requests sent or received.">
            {p.deals.map((d) => (
              <li key={d.id} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                  <p className="min-w-0"><span className="text-muted">{d.side === "buying" ? "Asked" : "Was asked by"}</span> <Link href={`/admin/users/${d.otherId}`} className="font-medium underline-offset-4 hover:underline">{d.other}</Link></p>
                  <Pill tone={d.handedOver ? "positive" : d.status === "accepted" ? "accent" : "neutral"}>{d.handedOver ? "handed over" : d.status}</Pill>
                </div>
                <p className="mt-0.5 text-[13px] text-muted"><Link href={`/listings/${d.listingId}`} className="underline-offset-4 hover:underline">{d.event}</Link> · <span className="num">{d.quantity} × {formatPaise(d.pricePaise)}</span> · {relativeTime(d.createdAt)}</p>
                {/* No prefetch: opening a conversation is logged, so it must only happen on a tap. */}
                {mod.platform && <Link href={`/admin/deals/${d.id}`} prefetch={false} className="tap mt-1 inline-block text-[14px] font-medium text-accent-strong underline-offset-4 hover:underline">Read the conversation</Link>}
                {mod.platform && ["pending", "accepted"].includes(d.status) && (
                  <details className="mt-1">
                    <summary className="tap w-fit cursor-pointer list-none text-[14px] font-medium text-accent-strong underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">Stop this</summary>
                    <div className="mt-3"><OwnerDecision target={d.id} op="close-deal" label="Hold to stop it" /></div>
                  </details>
                )}
              </li>
            ))}
          </Section>

          <Section title="Reports" count={p.reports.length} none="No reports by or about them.">
            {p.reports.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0">
                <p className="min-w-0"><span className="text-muted">{r.by ? "They reported" : "About them"}:</span> <Link href={`/admin/reports/${r.id}`} className="font-medium underline-offset-4 hover:underline">{REPORT_REASONS[r.reason]}</Link></p>
                <span className="text-[13px] text-muted">{r.status.replace("_", " ")} · {relativeTime(r.createdAt)}</span>
              </li>
            ))}
          </Section>

          <Section title="Decisions about them" count={p.history.length} none="None yet.">
            {p.history.map((h) => (
              <li key={h.id} className="py-3 first:pt-0 last:pb-0">
                <p><span className="font-medium">{h.action.replace(/_/g, " ")}</span> <span className="text-muted">by {h.actorName ?? "the server"}</span></p>
                <p className="text-[13px] text-muted">{formatDateTime(h.createdAt)} · {h.reason}</p>
              </li>
            ))}
          </Section>
        </div>

        <div className="flex flex-col gap-5 max-lg:order-first">
          <Panel>
            <PanelHeader title="Account" />
            <div className="px-5 pb-3">
              <KeyValue items={[
                { label: "Email", value: <span className="break-all">{p.email ?? "none"}</span> },
                ...(mod.role === "admin" ? [{ label: "WhatsApp", value: <span className="num">{p.whatsappNumber ?? "none"}</span> }] : []),
                { label: "Last sign-in", value: p.lastSeenAt ? relativeTime(p.lastSeenAt) : "only the first one" },
                { label: "Email alerts", value: p.emailAlerts ? "on" : "off" },
              ]} />
            </div>
          </Panel>
          {me && <Panel className="p-5 text-sm text-muted">That&apos;s you, so there&apos;s nothing to change here.</Panel>}
          {!me && p.platform && <Panel className="p-5 text-sm text-muted">This person runs ResTix. Nobody can change their account in the app.</Panel>}
          {!me && !p.platform && p.role && !status.length && <Panel className="p-5 text-sm text-muted">Only the person who runs ResTix can act on a team member.</Panel>}
          {status.length > 0 && <Panel><PanelHeader title="Account status" sub="Restricted: can look, can't list or ask. Suspended: locked out, and their tickets come down." /><div className="px-5 pb-5"><ModForm hidden={{ userId: p.id }} compact ops={status} placeholder="Shown to the person" /></div></Panel>}
          {roles.length > 0 && <Panel><PanelHeader title="Role" sub="Moderators and college admins see only their own college." /><div className="px-5 pb-5"><ModForm hidden={{ userId: p.id }} compact ops={roles} reasonLabel="Reason for the role change" /></div></Panel>}
          {colleges.length > 0 && <Panel><PanelHeader title="Details" /><div className="px-5 pb-5"><EditStudent userId={p.id} collegeId={p.collegeId} name={p.displayName} number={p.whatsappNumber ?? null} colleges={colleges} /></div></Panel>}
          {mod.platform && p.closedAt && <Panel><PanelHeader title="Closed account" sub="They closed it themselves. Everything is kept. Open it again so they can sign in." /><div className="px-5 pb-5"><OwnerDecision target={p.id} op="reopen" label="Hold to open it again" /></div></Panel>}
          {mod.platform && !me && !p.platform && <DeletePerson userId={p.id} name={p.displayName} />}
        </div>
      </div>
    </>
  );
}
