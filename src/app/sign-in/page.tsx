import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/safe-redirect";
import { devAuthEnabled, env, supabaseAuthConfigured } from "@/server/env";
import { getViewer } from "@/server/auth/viewer";
import { DEV_USERS } from "@/server/dev-fixtures";
import { publicColleges, publicEventBySlug } from "@/server/events";
import { isAllowedDomain } from "@/lib/email-domain";
import { CollegeFinder } from "@/components/college-finder";
import { MomentHost } from "@/components/moment";
import { devSignIn, signInWithGoogle, signOut } from "../auth/actions";
import { PublicFooter, PublicHeader } from "@/components/shell/public-header";
import { GoogleG } from "@/components/google-g";
import { Notice, Panel } from "@/components/ui/bits";
import { Field, Input, Checkbox } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { LoopVideo } from "@/components/loop-video";
import { CLIPS } from "@/components/landing-photos";
import { BadgeCheck, Lock, Wallet, type LucideIcon } from "lucide-react";

export const metadata: Metadata = { title: "Sign in" };

const PERKS: [LucideIcon, string][] = [
  [Lock, "your number stays hidden till you say yes"],
  [BadgeCheck, "college emails only"],
  [Wallet, "₹0 fees. we never touch your money"],
];

/** The event someone was on their way to: real events only, so signing in has a reason. */
async function eventFrom(next: string): Promise<string | null> {
  const slug = /^\/events\/([a-z0-9-]{2,80})$/.exec(next)?.[1];
  return slug ? (await publicEventBySlug(slug).catch(() => null))?.name ?? null : null;
}

function errorCopy(code: string | undefined): { title: string; body: string } | null {
  switch (code) {
    case undefined:
      return null;
    case "domain_not_allowed":
      return {
        title: "That college isn't on ResTix yet",
        body: "ResTix only lets in college Google accounts from colleges it supports. Sign in again and pick your college account in Google's account chooser. The colleges ResTix works at are listed on this page.",
      };
    case "unverified_email":
      return { title: "Email not verified", body: "Google didn't confirm this email address, so we can't let it in. Use your verified college account." };
    case "college_not_configured":
      return { title: "Your college isn't set up yet", body: "Your email domain is allowed but no college is linked to it. Ask the ResTix admins to finish setup." };
    case "closed":
      return { title: "This account is closed", body: "It was closed from its Account page. To open it again, write to restix.co@gmail.com from this email address." };
    case "joining_paused":
      return { title: "New accounts are paused", body: "ResTix isn't taking new people right now. If you already have an account, sign in with the same email as before." };
    case "cancelled":
      return { title: "Sign-in cancelled", body: "No worries. Hit the button again whenever you're ready." };
    case "expired":
      return { title: "That sign-in expired", body: "The sign-in link timed out or was already used. Start again." };
    case "provider":
      return { title: "Google sign-in isn't responding", body: "We couldn't reach the sign-in service. Wait a minute and try again." };
    case "not_configured":
      return { title: "Sign-in isn't configured", body: "This deployment has no Google sign-in configured yet. If you run ResTix, see docs/DEPLOYMENT.md." };
    case "no_profile":
      return { title: "Your sign-in didn't finish", body: "Sign out and sign in again to complete setup." };
    case "rate_limited":
      return { title: "Too many attempts", body: "Wait a few minutes before trying again." };
    case "invalid_email":
      return { title: "That email doesn't look right", body: "Enter a full address like name@college.edu.in." };
    default:
      return { title: "Something went wrong", body: "Try signing in again." };
  }
}

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const sp = await searchParams;
  const next = safeNext(typeof sp.next === "string" ? sp.next : undefined);
  const error = typeof sp.error === "string" ? sp.error : undefined;
  const viewer = await getViewer();
  if (viewer && !error && (viewer.access === "ok" || viewer.access === "restricted")) redirect(next);

  const { allowedDomains } = env();
  const colleges = await publicColleges((d) => isAllowedDomain(d, allowedDomains)).catch(() => []);
  const message = errorCopy(error);
  const eventName = await eventFrom(next);
  const perks = PERKS.map(([Icon, text]) => (
    <li key={text} className="flex items-center gap-3.5 border-t border-white/20 py-3.5 text-[16px] font-medium sm:text-[18px]">
      <Icon className="size-5 flex-none text-[#ff9cc4]" aria-hidden /> {text}
    </li>
  ));
  const google = supabaseAuthConfigured();
  const dev = devAuthEnabled();

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <MomentHost />
      <PublicHeader hideSignIn />
      <main className="flex-1">
      {/* One scene: the night behind, the promise on it, and the pass you sign in on. */}
      <section aria-label="Sign in" className="mx-auto w-full max-w-[1320px] px-3 sm:px-6">
        <div className="relative isolate grid grid-cols-[minmax(0,1fr)] gap-8 overflow-hidden rounded-[32px] bg-[#1a0a12] px-4 pt-9 pb-5 text-white sm:rounded-[40px] sm:p-10 md:min-h-[min(calc(100dvh-7rem),46rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,29rem)] lg:items-center lg:gap-14 lg:p-16">
          <LoopVideo priority src={CLIPS.blueStage.src} poster={CLIPS.blueStage.poster} className="absolute inset-0 -z-20" />
          <span aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(100deg,rgb(20_5_13/0.92),rgb(60_12_34/0.72)_52%,rgb(107_29_62/0.42))]" />

          <div className="px-2 sm:px-0">
            <h1 className="font-display text-[clamp(3.5rem,14vw,7.25rem)] leading-[0.94] font-extrabold tracking-[-0.05em] lg:text-[clamp(5rem,8.2vw,7.5rem)]">
              <span className="hero-line" style={{ "--i": 0 } as React.CSSProperties}>get in.</span>
              <br />
              <span className="hero-line text-[#ff9cc4]" style={{ "--i": 1 } as React.CSSProperties}>it&apos;s one tap.</span>
            </h1>
            <ul className="mt-9 hidden max-w-[30rem] flex-col lg:flex">{perks}</ul>
          </div>

          <div className="flex flex-col gap-4">
          {message && <Notice tone={error === "cancelled" ? "info" : "error"} title={message.title}>{message.body}</Notice>}

          {viewer && error && (
            <Notice tone="info" title={`Signed in as ${viewer.email}`}>
              <form action={signOut} className="mt-2">
                <button className="font-medium underline">Sign out and use another account</button>
              </form>
            </Notice>
          )}

            <div className="pass-wrap relative">
              <div className="pass bg-surface text-ink">
                <div className="px-6 pt-8 pb-7 sm:px-8 sm:pt-9">
                  <h2 className="font-display text-[clamp(1.9rem,5vw,2.5rem)] leading-[0.96] font-extrabold tracking-[-0.04em]">
                    {eventName ? <>see tickets for {eventName}</> : "use your college account"}
                  </h2>
                  <p className="mt-3 text-[16px] leading-relaxed text-muted">No password to make. We only get your name and college email.</p>
                  {google ? (
                    <form action={signInWithGoogle} className="mt-6">
                      <input type="hidden" name="next" value={next} />
                      <SubmitButton variant="dark" size="lg" className="cta-shine h-16! w-full rounded-[16px]! text-[17px]!" pendingLabel="Opening Google…">
                        <span className="grid size-7 place-items-center rounded-full bg-white"><GoogleG /></span>
                        Continue with Google
                      </SubmitButton>
                    </form>
                  ) : (
                    <Notice tone="warning" className="mt-6" title="Google sign-in isn't configured here">
                      Set <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> and enable the Google provider in Supabase. Steps are in docs/DEPLOYMENT.md.
                    </Notice>
                  )}
                </div>
                <div className="pass-stub flex items-center justify-between gap-4">
                  <p className="text-[13px] leading-snug text-muted">
                    By continuing you agree to the <Link href="/terms" className="underline">terms</Link> and{" "}
                    <Link href="/privacy" className="underline">privacy policy</Link>.
                  </p>
                </div>
              </div>
            </div>
            <ul className="flex flex-col px-2 lg:hidden">{perks}</ul>
          </div>
        </div>
      </section>

      {dev && (
        <div className="mx-auto mt-8 w-full max-w-[34rem] px-4 sm:px-6">
            <Panel className="border-dashed p-6">
              <h2 className="text-base font-semibold">Development sign-in</h2>
              <p className="mt-1 text-[13px] text-muted">
                Local only. Disabled in production builds and on Vercel. The same domain rules apply.
              </p>
              <div className="mt-4 flex flex-col gap-2">
                {DEV_USERS.map((u) => (
                  <form key={u.id} action={devSignIn}>
                    <input type="hidden" name="email" value={u.email} />
                    <input type="hidden" name="name" value={u.name} />
                    <input type="hidden" name="next" value={next} />
                    <SubmitButton variant="secondary" className="w-full justify-between" pendingLabel="Signing in…">
                      <span>{u.name}</span>
                      <span className="text-[13px] font-normal text-muted">{u.email}</span>
                    </SubmitButton>
                  </form>
                ))}
              </div>
              <form action={devSignIn} className="mt-5 flex flex-col gap-4 border-t border-border pt-5">
                <input type="hidden" name="next" value={next} />
                <Field label="Any email" htmlFor="dev-email" hint="Try another domain to see the rejection.">
                  <Input id="dev-email" name="email" type="email" required placeholder={`you@${allowedDomains[0].replace(/^\*\./, "")}`} />
                </Field>
                <Field label="Name" htmlFor="dev-name" optional>
                  <Input id="dev-name" name="name" maxLength={40} />
                </Field>
                <Checkbox id="dev-unverified" name="unverified" label="Pretend the email is unverified" />
                <SubmitButton variant="dark" pendingLabel="Signing in…">Sign in locally</SubmitButton>
              </form>
            </Panel>
        </div>
      )}

      {colleges.length > 0 && (
        <section id="colleges" aria-labelledby="colleges-heading" className="mx-auto w-full max-w-[1200px] scroll-mt-6 px-4 pt-16 pb-16 sm:px-6 md:pt-24 md:pb-24">
          <h2 id="colleges-heading" className="font-display text-[clamp(2.25rem,4.6vw,3.75rem)] leading-[0.95] font-extrabold tracking-[-0.035em]">is your college in?</h2>
          <p className="mt-4 mb-6 max-w-[58ch] text-[17px] leading-relaxed text-ink-soft">
            {colleges.length} so far. Use the Google account your college gave you. Addresses under a college&apos;s domain work too, like <span className="whitespace-nowrap">you@smail.iitm.ac.in</span>.
          </p>
          <CollegeFinder colleges={colleges.map((c) => ({ slug: c.slug, name: c.name, shortName: c.shortName, domains: c.domains.map((d) => d.domain) }))} />
        </section>
      )}
      </main>

      <PublicFooter />
    </div>
  );
}
