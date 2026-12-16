import type { Metadata } from "next";
import { Handoff } from "@/components/handoff";
import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronDown, QrCode as QrIcon } from "lucide-react";
import { StallCode } from "@/components/stall-code";
import co2Jets from "@/assets/photos/own-co2-jets-wide.jpg";
import { CollegeBadge } from "@/components/college-badge";
import { AlertsSwitch } from "@/components/alerts-switch";
import { mailOn } from "@/server/mail";
import { CONTACT_EMAIL } from "@/lib/contact";
import { SoundToggle } from "@/components/sound-toggle";
import { NumberRoll } from "@/components/ui/number-roll";
import { requireViewer } from "@/server/auth/viewer";
import { privateProfile, profileSummary } from "@/server/profile";
import { myAppeals, myReports } from "@/server/moderation";
import { REPORT_REASONS } from "@/lib/validation";
import { formatLongDate, relativeTime } from "@/lib/format";
import { ProfileForm } from "./profile-form";
import { AppealForm, DeleteForm } from "./account-forms";
import { VerifiedEmail } from "@/components/listing-bits";
import { Notice, PageTitle, Pill } from "@/components/ui/bits";
import { signOut } from "@/app/auth/actions";
import { SubmitButton } from "@/components/ui/submit-button";

export const metadata: Metadata = { title: "Account" };

/** A quiet row that opens: for the things people rarely need. */
function Fold({ title, sub, open, children }: { title: string; sub?: ReactNode; open?: boolean; children: ReactNode }) {
  return (
    <details open={open || undefined} className="group border-t border-border first:border-t-0">
      <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 px-5 py-3.5 [&::-webkit-details-marker]:hidden sm:px-6">
        <span className="min-w-0">
          <span className="block text-[16px] font-semibold">{title}</span>
          {sub && <span className="block text-[14px] text-muted">{sub}</span>}
        </span>
        <ChevronDown aria-hidden className="size-5 flex-none text-muted transition-transform duration-300 group-open:rotate-180" />
      </summary>
      <div className="px-5 pt-1 pb-6 sm:px-6">{children}</div>
    </details>
  );
}

function Stat({ href, n, label }: { href: string; n: number; label: string }) {
  return (
    <Link href={href} className="group flex min-h-28 flex-col justify-between rounded-[18px] border border-border bg-surface p-4 transition-[border-color,transform] duration-200 ease-[var(--ease-out-expo)] hover:border-control-hover motion-safe:hover:-translate-y-0.5 motion-safe:active:scale-[0.98]">
      <span className={`num font-display text-[38px] leading-none font-extrabold tracking-[-0.04em] ${n === 0 ? "text-muted" : ""}`}><NumberRoll rollIn text={n.toLocaleString("en-IN")} /></span>
      <span className="flex items-center justify-between gap-2 text-[14px] text-muted">
        {label} <ArrowRight aria-hidden className="size-4 flex-none transition-transform duration-200 motion-safe:group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}

const APPEAL_TONE = { open: "warning", upheld: "neutral", reversed: "positive" } as const;

export default async function AccountPage({ searchParams }: PageProps<"/account">) {
  const sp = await searchParams;
  const viewer = await requireViewer("/account");
  const [priv, summary, reports, appeals] = await Promise.all([
    privateProfile(viewer.id),
    profileSummary(viewer.id),
    myReports(viewer.id),
    myAppeals(viewer.id),
  ]);
  const underAction = viewer.status !== "active";

  return (
    <Handoff><div>
      <PageTitle title="Account" />
      {sp.notice === "suspended" && (
        <Notice tone="error" className="mb-6" title="Your account is suspended">
          You can&apos;t use the marketplace while the suspension stands. {viewer.statusReason ? `Reason: ${viewer.statusReason}.` : ""} You can appeal below.
        </Notice>
      )}

      {/* Who you are here, as the pass it is: the same ticket you signed in on. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,21rem)]">
        <section aria-label="Your pass" className="relative isolate overflow-hidden rounded-[28px] bg-accent px-4 py-8 sm:px-10 sm:py-12">
          <Image src={co2Jets} alt="" placeholder="blur" priority sizes="(min-width: 1024px) 760px, 100vw" className="absolute inset-0 -z-20 size-full origin-top-left scale-[1.35] object-cover" />
          <span aria-hidden className="absolute inset-0 -z-10 bg-accent opacity-45 mix-blend-multiply" />
          <div className="pass-wrap mx-auto max-w-[34rem]">
            <div className="pass bg-surface">
              <div className="flex items-start gap-4 px-5 pt-6 pb-6 sm:gap-5 sm:px-7 sm:pt-7">
                <span aria-hidden className="grid size-16 flex-none place-items-center rounded-[18px] bg-accent font-display text-[34px] leading-none font-extrabold text-white sm:size-20 sm:text-[42px]">
                  {viewer.displayName.slice(0, 1).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-[clamp(1.6rem,5vw,2.25rem)] leading-[1] font-extrabold tracking-[-0.035em] [overflow-wrap:anywhere]">{viewer.displayName}</h2>
                  <p className="mt-1.5 text-[15px] leading-snug text-ink-soft">{viewer.collegeName}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {viewer.emailVerifiedAt ? <VerifiedEmail /> : <Pill tone="warning">Email not verified</Pill>}
                    {viewer.status !== "active" && <Pill tone="negative">{viewer.status === "restricted" ? "Restricted" : "Suspended"}</Pill>}
                  </div>
                </div>
                <CollegeBadge shortName={viewer.collegeShortName} size="md" className="max-sm:hidden" />
              </div>
              <div className="pass-stub flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-medium">{priv?.email ?? viewer.email}</p>
                  <p className="text-[13px] text-muted">{viewer.emailVerifiedAt && <span className="max-sm:hidden">Verified {formatLongDate(viewer.emailVerifiedAt)}. </span>}Only you and moderators see this.</p>
                </div>
                {viewer.access === "ok" && (
                  <StallCode sellerId={viewer.id} name={viewer.displayName} live={summary.activeListings} className="group/qr flex flex-none items-center gap-2 rounded-[12px] bg-primary px-3 py-2 text-[14px] font-semibold text-on-primary transition-transform active:scale-95">
                    <QrIcon className="size-5 transition-transform group-hover/qr:rotate-6" aria-hidden /> My stall
                  </StallCode>
                )}
              </div>
            </div>
          </div>
        </section>

        <section aria-label="Your activity, only you see this" className="grid grid-cols-2 gap-3 lg:gap-4">
          <Stat href="/selling?tab=live" n={summary.activeListings} label="Live now" />
          <Stat href="/selling?tab=closed" n={summary.sold} label="Sold" />
          <Stat href="/inquiries?tab=received" n={summary.inquiriesReceived} label="Requests in" />
          <Stat href="/inquiries?tab=sent" n={summary.inquiriesSent} label="Requests out" />
        </section>
      </div>

      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-2">
        <section aria-labelledby="number-heading" className="rounded-[22px] border border-border bg-surface p-5 sm:p-6">
          <h2 id="number-heading" className="font-display text-[24px] leading-tight font-extrabold tracking-[-0.03em]">your number</h2>
          <p className="mt-1.5 mb-5 text-[15px] leading-relaxed text-muted">Hidden by default. It&apos;s shared only with someone you&apos;re doing a handover with, and only if you choose to.</p>
          <ProfileForm displayName={viewer.displayName} whatsapp={priv?.whatsappNumber ?? null} numberOnly />
        </section>

        <section aria-labelledby="app-heading" className="overflow-hidden rounded-[22px] border border-border bg-surface">
          <h2 id="app-heading" className="px-5 pt-5 pb-3 font-display text-[24px] leading-tight font-extrabold tracking-[-0.03em] sm:px-6 sm:pt-6">alerts and sound</h2>
          {mailOn() && <div id="alerts" className="scroll-mt-24 border-t border-border px-5 py-3.5 sm:px-6"><AlertsSwitch on={priv?.emailAlerts ?? false} /></div>}
          <div className="flex min-h-16 items-center justify-between gap-4 border-t border-border px-5 py-3 sm:px-6">
            <span><span className="block text-[16px] font-semibold">Sounds</span><span className="block text-[14px] text-muted">Quiet, only after a tap</span></span>
            <SoundToggle className="rounded-full border border-border px-3.5" />
          </div>
          <Link href="/safety" className="flex min-h-16 items-center justify-between gap-4 border-t border-border px-5 py-3 hover:bg-raised sm:px-6">
            <span><span className="block text-[16px] font-semibold">Staying safe</span><span className="block text-[14px] text-muted">How to check a ticket before you pay</span></span>
            <ArrowRight aria-hidden className="size-5 flex-none text-muted" />
          </Link>
          <a href={`mailto:${CONTACT_EMAIL}`} className="flex min-h-16 items-center justify-between gap-4 border-t border-border px-5 py-3 hover:bg-raised sm:px-6">
            <span><span className="block text-[16px] font-semibold">Ask us anything</span><span className="block text-[14px] text-muted">{CONTACT_EMAIL}</span></span>
            <ArrowRight aria-hidden className="size-5 flex-none text-muted" />
          </a>
          <form action={signOut} className="flex min-h-16 items-center justify-between gap-4 border-t border-border px-5 py-3 sm:px-6">
            <span className="text-[16px] font-semibold">Done for now?</span>
            <SubmitButton variant="secondary" pendingLabel="Signing out…">Sign out</SubmitButton>
          </form>
        </section>
      </div>

      <section aria-label="Reports, appeals and your account" className="mt-5 overflow-hidden rounded-[22px] border border-border bg-surface">
        <Fold title="What “verified” means" sub="And what it doesn't">
          <p className="max-w-[62ch] text-[15px] leading-relaxed text-ink-soft">
            Verification means you control a college Google account. It isn&apos;t proof of enrolment, and it never vouches for a ticket.
          </p>
        </Fold>
        <Fold title="Reports you sent" sub={reports.length === 0 ? "None. Hopefully it stays that way." : `${reports.length} so far. The person isn't told who sent them.`}>
        {reports.length === 0 ? (
          <p className="text-sm text-muted">Nothing here. Spot something off? Every listing has a report link.</p>
        ) : (
          <ul className="divide-y divide-rule text-sm">
            {reports.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-4 py-2.5">
                <span className="min-w-0">
                  <span className="font-medium">{REPORT_REASONS[r.reason]}</span>
                  <span className="text-muted"> · {String(r.targetSnapshot.event ?? r.targetSnapshot.userName ?? "")} · {relativeTime(r.createdAt)}</span>
                </span>
                <Pill tone={r.status === "resolved" ? "positive" : r.status === "dismissed" ? "neutral" : "warning"}>
                  {r.status === "in_review" ? "In review" : r.status[0].toUpperCase() + r.status.slice(1)}
                </Pill>
              </li>
            ))}
          </ul>
        )}
        </Fold>
        <Fold title="Appeals" sub={underAction ? "Think a moderator got it wrong? Tell us why." : "If a moderator ever restricts you or removes a listing"} open={underAction || appeals.length > 0}>
          <div id="appeal" className="scroll-mt-24">
        {appeals.length > 0 && (
          <ul className="mb-5 flex flex-col gap-3 text-sm">
            {appeals.map((a) => (
              <li key={a.id} className="rounded-[var(--radius-control)] bg-raised p-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted">{relativeTime(a.createdAt)}</span>
                  <Pill tone={APPEAL_TONE[a.status as keyof typeof APPEAL_TONE] ?? "neutral"}>
                    {a.status === "open" ? "Waiting" : a.status === "reversed" ? "Decision reversed" : "Decision upheld"}
                  </Pill>
                </div>
                <p className="mt-1.5 line-clamp-2">{a.message}</p>
                {a.decisionNote && <p className="mt-1.5 text-muted">Moderator: {a.decisionNote}</p>}
              </li>
            ))}
          </ul>
        )}
            <AppealForm />
          </div>
        </Fold>
        <Fold title="Delete account" sub="Permanent. It can't be undone.">
          <p className="mb-5 max-w-[62ch] text-[15px] leading-relaxed text-ink-soft">
            Permanently removes your profile, listings, requests and outcome confirmations. Reports you sent stay, without your name, so moderation history isn&apos;t lost.
            {underAction && " Accounts under a restriction can't be deleted until that's resolved; you can appeal above."}
          </p>
          <DeleteForm />
        </Fold>
      </section>
    </div></Handoff>
  );
}
