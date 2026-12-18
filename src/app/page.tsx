import type { Metadata } from "next";
import Link from "@/components/ui/link";
import Image, { type StaticImageData } from "next/image";
import smokeRed from "@/assets/photos/own-smoke-red.jpg";
import stagePurple from "@/assets/photos/own-stage-purple.jpg";
import { photosFor } from "@/lib/event-photos";
import { ArrowRight, BadgeCheck, Flag, Lock } from "lucide-react";
import { getViewer } from "@/server/auth/viewer";
import { publicColleges, publicUpcomingEvents } from "@/server/events";
import { isAllowedDomain } from "@/lib/email-domain";
import { CollegeWall } from "@/components/college-wall";
import { CollegeFinder } from "@/components/college-finder";
import { MomentHost } from "@/components/moment";
import { Tape } from "@/components/tape";
import { env } from "@/server/env";
import { formatPaise } from "@/lib/money";
import { formatDate, formatTime, TIME_ZONE } from "@/lib/format";
import { bandStyle } from "@/lib/tint";
import type { TicketFormat } from "@/lib/listing-rules";
import { PublicHeader } from "@/components/shell/public-header";
import { ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/bits";
import { TrackView } from "@/components/track";
import { SiteFooter } from "@/components/site-footer";
import { CLIPS, MOMENT_PHOTO } from "@/components/landing-photos";
import { LoopVideo } from "@/components/loop-video";
import { type TicketData } from "@/components/ticket-card";
import { NumberRoll } from "@/components/ui/number-roll";
import { VelocityTilt } from "@/components/velocity-tilt";
import { MotionRoot } from "@/components/motion-root";
import { FormatShowcase } from "@/components/format-showcase";
import { HowItWorks } from "@/components/how-it-works";

// The tape strip under the hero: the rules, said the way people say them.
const TAPE = ["spare ticket? sorted", "your number stays private", "₹0 fees. no cap.", "verified college emails only", "no group-chat spam", "check it before you pay", "report anything sus"];

// One size for every section heading below the hero.
const H2 = "font-display text-[clamp(2.25rem,4.6vw,3.75rem)] leading-[0.95] font-extrabold tracking-[-0.035em] text-balance";

const BIG = "cta-shine h-16! rounded-[16px]! px-7! text-[17px]! sm:px-9! sm:text-[19px]!";

// The second tape: why people end up here. Runs the other way, in our colour.
const MOODS = ["exam moved? sell it", "friend bailed? sell theirs", "last-minute plan? check here", "wristband on, phone away", "got two? keep one", "see it, then pay for it", "someone's looking for yours"];

export const metadata: Metadata = {
  title: { absolute: "ResTix: spare ticket? sorted." },
  description: "The ticket exchange for verified students. Sell the ticket you can't use without posting your number in every group chat: it stays private until you accept a buyer.",
  robots: { index: true, follow: true },
  openGraph: { title: "ResTix: spare ticket? sorted.", description: "The ticket exchange for verified students." },
};

const FAQ = [
  {
    tab: "Payments",
    q: "Does ResTix take my money?",
    a: "Never. No payments, no fees, no escrow. You and the other person agree a price and pay each other directly, ideally at the handover after you've seen the ticket. That also means ResTix can't refund or recover money sent privately, so don't pay in advance.",
  },
  {
    tab: "Who's on it",
    q: "Who can see my listings?",
    a: "Only students who signed in with a verified college Google account. Your email address is never shown to anyone; people see the name on your college Google account.",
  },
  {
    tab: "Events",
    q: "Which events can I list for?",
    a: "Any event the admins have added, and you can suggest one that's missing. If the organisers don't allow resale, or cap it at face value, the event is marked and ResTix enforces it for you.",
  },
  {
    tab: "Handovers",
    q: "How do handovers work?",
    a: "Physical tickets (wristbands, paper tickets, passes, tokens) change hands in person, somewhere public. QR, email and app tickets are sent digitally. Either way, check the ticket before you pay, and report anything off.",
  },
  {
    tab: "Privacy",
    q: "Will my number get leaked?",
    a: "No. Your phone number is never on a listing, a profile or a request. When a seller accepts a buyer, those two (and only those two) get each other's WhatsApp, with a message already written. Until then, it's just names.",
  },
  {
    tab: "Trouble",
    q: "Something went wrong. Now what?",
    a: "Report the listing, including problems with the person behind it. Moderators review reports, can take listings down and restrict accounts, and every action is logged. Reports are private, and decisions can be appealed.",
  },
];

// What each kind of ticket looks like on ResTix. Illustrations, labelled as examples on the page.
const EXAMPLES: (Pick<TicketData, "eventName" | "ticketTypeName" | "format" | "quantity" | "askingPricePaise"> & { face?: number; bulk?: [number, number]; offers?: boolean })[] = [
  { eventName: "Fest night", ticketTypeName: "Day pass", format: "wristband", quantity: 2, askingPricePaise: 60000, face: 80000 },
  { eventName: "Indie gig", ticketTypeName: "Standing", format: "paper", quantity: 1, askingPricePaise: 45000, face: 45000 },
  { eventName: "Comedy night", ticketTypeName: "Row F", format: "qr", quantity: 1, askingPricePaise: 79900, offers: true },
  { eventName: "Stadium show", ticketTypeName: "Gold", format: "app", quantity: 4, askingPricePaise: 250000, face: 220000, bulk: [3, 230000] },
  { eventName: "Freshers party", ticketTypeName: "Entry", format: "email", quantity: 1, askingPricePaise: 30000, face: 50000 },
  { eventName: "Film fest", ticketTypeName: "All-access", format: "pass", quantity: 1, askingPricePaise: 120000 },
  { eventName: "Food carnival", ticketTypeName: "Food coupons", format: "token", quantity: 5, askingPricePaise: 10000, offers: true },
];

// What each format is called on the showcase, and how it changes hands. Plain, because it's safety.
const FORMAT_NOTES: Record<string, [string, string]> = {
  wristband: ["Wristband", "Handed over in person. Check the clasp hasn't been cut before you pay."],
  paper: ["Paper", "A printed ticket or stub. Meet somewhere public and look at it first."],
  qr: ["QR", "Sent as a PDF or screenshot. Get it before you pay, and never post the code."],
  app: ["App", "Moves inside the ticketing app. Transfer first, then pay."],
  email: ["Email", "A booking email or confirmation, forwarded or reissued in the organiser's system."],
  pass: ["Pass", "A lanyard, pass or entry card. In person, and check the name and date on it."],
  token: ["Tokens", "Food coupons, drink tokens, stamp cards. Count them at the handover."],
};

// The night behind each kind on the showcase.
const KIND_PHOTOS: Record<string, StaticImageData> = {
  wristband: stagePurple, paper: photosFor("concert")[0], qr: photosFor("concert")[2], app: photosFor("sports")[0], email: smokeRed, pass: photosFor("other")[2], token: photosFor("other")[1],
};

const example = (e: (typeof EXAMPLES)[number], i: number): TicketData => ({
  id: `example-${e.format}`,
  eventId: `example-${i * 7 + 3}`,
  eventName: e.eventName,
  // Always a few weeks off, so an example never says it "already happened".
  eventStartsAt: new Date(Math.floor(Date.now() / 86_400_000) * 86_400_000 + (21 + i * 3) * 86_400_000 + 13.5 * 3_600_000),
  ticketTypeName: e.ticketTypeName,
  format: e.format as TicketFormat,
  quantity: e.quantity,
  askingPricePaise: e.askingPricePaise,
  faceValuePaise: e.face ?? null,
  priceNegotiable: e.offers,
  bulkMinQuantity: e.bulk?.[0] ?? null,
  bulkPricePaise: e.bulk?.[1] ?? null,
});

export default async function Landing({ searchParams }: PageProps<"/">) {
  const sp = await searchParams;
  const { allowedDomains } = env();
  const [viewer, data, colleges] = await Promise.all([
    getViewer().catch(() => null),
    publicUpcomingEvents().catch(() => null),
    publicColleges((d) => isAllowedDomain(d, allowedDomains)).catch(() => []),
  ]);
  const signedIn = viewer && (viewer.access === "ok" || viewer.access === "restricted");
  const events = data?.events ?? [];
  const totalTickets = data?.totalTickets ?? 0;
  const cta = signedIn ? (
    <ButtonLink href="/tickets" size="lg" variant="dark" className={BIG}>Open ResTix <ArrowRight className="size-4" aria-hidden /></ButtonLink>
  ) : (
    <ButtonLink href="/sign-in" size="lg" variant="dark" className={BIG}>Sign in with your college email <ArrowRight className="size-5" aria-hidden /></ButtonLink>
  );

  return (
    <div className="overflow-x-clip">
      <TrackView name="landing_viewed" />
      <MotionRoot />
      <VelocityTilt />
      <MomentHost />
      <PublicHeader />
      <main id="main">

      {sp.notice === "deleted" && (
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6"><Notice tone="success">Your account is closed. Take care.</Notice></div>
      )}
      {sp.notice === "forbidden" && (
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6"><Notice tone="warning">That page is for moderators only.</Notice></div>
      )}

      {/* Hero: the line, and a real night on stage carrying the live exchange. */}
      {/* One screen on a laptop: the line and the live board side by side, centred in the space above the tape. */}
      <section className="mx-auto grid max-w-[1200px] grid-cols-[minmax(0,1fr)] items-center gap-10 px-4 pt-6 pb-14 sm:px-6 md:min-h-[min(calc(100svh-72px-5.5rem),760px)] md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-14 md:pt-4 md:pb-16">
        <div>
          <h1 className="font-display text-[clamp(3rem,7vw,6.25rem)] leading-[0.88] font-extrabold tracking-[-0.045em]">
            <span className="hero-line" style={{ "--i": 0 } as React.CSSProperties}>spare ticket?</span>
            <br />
            <span className="hero-line text-accent-strong" style={{ "--i": 1 } as React.CSSProperties}>sorted.</span>
          </h1>
          <p className="mt-7 max-w-[40ch] text-lg leading-relaxed text-ink-soft">
            Sell the ticket you can&apos;t use, no group-chat spam. Your number stays hidden till you say yes.
          </p>
          {/* One big thing to do, one small one. */}
          <div className="hero-cta mt-8 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
            {cta}
            <div className="grid gap-2.5 sm:flex sm:gap-3">
              <Link href="#how" className="inline-flex h-14 items-center justify-center rounded-[16px] border border-control bg-surface px-6 text-[16px] sm:h-16 font-medium transition-[border-color,transform] hover:border-control-hover active:scale-[0.98]">
                How it works
              </Link>
            </div>
          </div>
        </div>

        <div className="relative">
          <div className="relative overflow-hidden rounded-[30px] bg-accent px-3 py-5 sm:rounded-[36px] sm:p-8">
            <LoopVideo priority src={CLIPS.stageLights.src} poster={CLIPS.stageLights.poster} className="absolute inset-0" />
            {/* A wash of the accent keeps the panel ours, whatever colour the stage was. */}
            <span aria-hidden className="absolute inset-0 bg-accent opacity-35 mix-blend-multiply" />
            <div data-ui className="relative rounded-[20px] bg-surface p-4 shadow-[0_24px_60px_-28px_rgba(56,10,30,0.7)] sm:p-5">
              <span className="sticker absolute -right-2 -bottom-4 z-10 rounded-full bg-sticker px-3.5 py-1.5 text-sm font-bold whitespace-nowrap text-sticker-ink sm:-right-5">
                free. no cap.
              </span>
              <div className="flex items-end justify-between gap-4">
                <h2 className="flex items-center gap-2 text-[15px] font-semibold">
                  {totalTickets > 0 ? <><span aria-hidden className="live-dot size-2 rounded-full bg-positive" /> On the exchange right now</> : "Coming up"}
                </h2>
                {totalTickets > 0 && <p className="text-right leading-none">
                  <span className="num block font-display text-[28px] font-extrabold tracking-[-0.03em]"><NumberRoll rollIn text={String(totalTickets)} /></span>
                  <span className="text-[11px] text-muted">{totalTickets === 1 ? "ticket" : "tickets"} live</span>
                </p>}
              </div>
              {events.length === 0 ? (
                <p className="mt-6 mb-2 text-sm text-muted">
                  no upcoming events listed yet. when the next one is announced, it shows up here.
                </p>
              ) : (
                <ul className="rise-list mt-4 flex flex-col gap-2.5">
                  {events.slice(0, 5).map((e) => {
                    const [wd, day, mon] = landingDate(e.startsAt);
                    return (
                      <li key={e.id}>
                        {/* Each row is a small ticket: date block, the event, and a stub with the live price. */}
                        <Link
                          href={`/events/${e.slug}`}
                          style={bandStyle(e.id) as React.CSSProperties}
                          className="mini-tix group flex items-stretch overflow-hidden rounded-[14px] bg-[var(--band)] transition-transform duration-300 ease-[var(--ease-out-expo)] active:scale-[0.98] motion-safe:hover:-translate-y-0.5"
                        >
                          <span aria-hidden className="m-2 mr-0 flex w-11 flex-none flex-col items-center justify-center rounded-[10px] bg-[var(--band-strong)] py-1 leading-none text-[var(--band-ink)]">
                            <span className="num font-display text-[19px] font-extrabold tracking-[-0.03em] text-ink">{day}</span>
                            <span className="mt-0.5 text-[10px] font-bold">{mon}</span>
                            <span className="text-[9.5px] opacity-80">{wd}</span>
                          </span>
                          <span className="flex min-w-0 flex-1 flex-col justify-center px-3 py-2.5">
                            <span className="line-clamp-2 text-[14px] leading-snug font-semibold">{e.name}</span>
                            <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[12px] text-[var(--band-ink)]">
                              {e.isFixture && <span className="flex-none rounded-full bg-notice-soft px-1.5 text-[10.5px] font-medium text-notice-ink">sample</span>}
                              <span className="truncate"><span className="sr-only">{formatDate(e.startsAt)}, </span>{formatTime(e.startsAt)} · {e.collegeShortName}{e.venue ? ` · ${e.venue}` : ""}</span>
                            </span>
                          </span>
                          <span className="relative flex w-[5.6rem] flex-none flex-col items-end justify-center bg-[var(--band-strong)] px-3 py-2 text-right before:absolute before:top-2 before:bottom-2 before:left-0 before:border-l-2 before:border-dotted before:border-[color-mix(in_oklab,var(--band-ink)_35%,transparent)]">
                            {e.availableTickets > 0 ? (
                              <>
                                <span className="text-[10.5px] text-[var(--band-ink)]">from</span>
                                <span className="num text-[16px] leading-tight font-bold whitespace-nowrap"><NumberRoll text={formatPaise(e.lowestPricePaise!)} /></span>
                                <span className="text-[10.5px] text-[var(--band-ink)]">{e.availableTickets} up</span>
                              </>
                            ) : (
                              <span className="text-[12px] text-[var(--band-ink)]">{totalTickets > 0 ? "none yet" : "be first"}</span>
                            )}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
              <p className="mt-4 text-[12px] text-muted">Live counts. Seller names and details are only visible once you sign in.</p>
            </div>
          </div>
        </div>
      </section>

      {/* The house rules as a band of tape, leaning up like a slash, always running. */}
      <Tape lines={TAPE} lean="up" className="-mb-[2.4vw]" />

      {/* How it works first: the clearest argument is watching it happen. */}
      <section id="how" aria-labelledby="how-heading" className="scroll-mt-4 bg-[#0e0e10] pt-16 pb-20 text-white md:pt-28 md:pb-28">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
            <h2 id="how-heading" data-reveal className={H2}>how it works</h2>
            <p data-reveal style={{ "--i": 1 } as React.CSSProperties} className="text-[17px] text-white/70">Four moves, about a minute. No middleman, no fees.</p>
          </div>
          <HowItWorks />
        </div>
      </section>

      {/* The second tape closes the dark section and leads into the colleges. */}
      <Tape lines={MOODS} lean="down" tone="accent" className="-mt-[2.8vw] mb-[0.5vw]" />

      {/* Where it works: the line on the left, the colleges drifting past on the right. */}
      {colleges.length > 1 && (
        <section aria-labelledby="colleges-heading" className="mx-auto grid max-w-[1200px] grid-cols-[minmax(0,1fr)] gap-10 px-4 pt-12 pb-16 sm:px-6 md:pt-16 md:pb-24 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-center lg:gap-16">
          <div>
            <h2 id="colleges-heading" data-reveal className={H2}><NumberRoll rollIn text={String(colleges.length)} /> colleges. is yours in?</h2>
            <p data-reveal style={{ "--i": 1 } as React.CSSProperties} className="mt-5 max-w-[40ch] text-lg leading-relaxed text-ink-soft">
              Sign in with your college email and you see your own campus&apos;s events, plus the fests that open up to other colleges.
            </p>
            <div className="mt-7"><CollegeFinder mode="quick" colleges={colleges.map((c) => ({ slug: c.slug, name: c.name, shortName: c.shortName, domains: c.domains.map((d) => d.domain) }))} /></div>
          </div>
          <CollegeWall colleges={colleges} />
        </section>
      )}

      {/* Every kind of ticket carries its own mark. */}
      {/* The section is cut like a ticket: perforated top and bottom edges, with a tear line just inside each. */}
      <section aria-labelledby="kinds-heading" className="perforated relative overflow-hidden bg-accent-soft py-20 md:py-28">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <FormatShowcase
            items={EXAMPLES.map((e, i) => ({
              key: e.format as TicketFormat,
              label: FORMAT_NOTES[e.format][0],
              rule: FORMAT_NOTES[e.format][1],
              photo: KIND_PHOTOS[e.format],
              tint: bandStyle(example(e, i).eventId) as React.CSSProperties,
              price: formatPaise(e.askingPricePaise),
            }))}
          >
            <h2 id="kinds-heading" data-reveal className={H2}>wristband, QR, paper, whatever.</h2>
            <p data-reveal style={{ "--i": 1 } as React.CSSProperties} className="mt-5 max-w-[34ch] text-lg leading-relaxed text-ink-soft">
              Every kind, one rule: check it, then pay. Tap one to see how it changes hands.
            </p>
            <p data-reveal style={{ "--i": 2 } as React.CSSProperties} className="mt-3 text-[13px] text-muted">Examples, not real listings.</p>
          </FormatShowcase>
        </div>
      </section>

      {/* Safe by default: four promises as one quiet list, icon beside each title. */}
      <section aria-labelledby="safe-heading" className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 md:py-28">
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
          <h2 id="safe-heading" data-reveal className={H2}>no randoms. no leaked numbers.</h2>
          <p data-reveal style={{ "--i": 1 } as React.CSSProperties} className="max-w-[34ch] text-[17px] text-ink-soft">What keeps it safe, without you having to think about it.</p>
        </div>
        <ul className="mt-10 grid gap-x-8 gap-y-6 sm:grid-cols-2 md:mt-12 lg:grid-cols-4">
          {[
            { icon: <BadgeCheck className="size-5" strokeWidth={2} />, tone: "bg-positive-soft text-positive", title: "Verified students", text: "College Google sign-in only. It proves the email, not the ticket." },
            { icon: <Lock className="size-5" strokeWidth={2} />, tone: "bg-accent-soft text-accent-strong", title: "Number stays yours", text: "Shared with one person, only after the seller says yes." },
            { icon: <span className="font-display text-[15px] font-extrabold">₹0</span>, tone: "bg-raised text-ink", title: "We never touch money", text: "No payments, no fees, no escrow. Pay after you've checked it." },
            { icon: <Flag className="size-5" strokeWidth={2} />, tone: "bg-negative-soft text-negative-ink", title: "Real moderators", text: "Reports get reviewed, every action is logged and can be appealed." },
          ].map((t, i) => (
            <li key={t.title} data-reveal style={{ "--i": i } as React.CSSProperties} className="flex items-start gap-4 border-t border-border pt-5">
              <span aria-hidden className={`grid size-11 shrink-0 place-items-center rounded-[14px] ${t.tone}`}>{t.icon}</span>
              <span className="min-w-0 pt-0.5">
                <span className="block text-[16px] leading-snug font-semibold tracking-[-0.01em]">{t.title}</span>
                <span className="mt-1 block text-[14px] leading-relaxed text-muted">{t.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* The moment: the whole width, one night (the page's one big photo). */}
      <section aria-labelledby="moment-heading" className="relative isolate flex min-h-[min(80vh,760px)] items-end overflow-hidden bg-primary">
        <Image
          src={MOMENT_PHOTO.wide}
          alt={MOMENT_PHOTO.alt}
          placeholder="blur"
          sizes="100vw"
          className="photo-settle absolute inset-0 -z-10 hidden size-full object-cover md:block"
          style={{ objectPosition: MOMENT_PHOTO.focus }}
        />
        <Image
          src={MOMENT_PHOTO.src}
          alt=""
          placeholder="blur"
          sizes="100vw"
          className="photo-settle absolute inset-0 -z-10 size-full object-cover md:hidden"
          style={{ objectPosition: MOMENT_PHOTO.focus }}
        />
        <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-black/80 via-black/35 to-black/5" />
        <div className="mx-auto w-full max-w-[1200px] px-4 pt-40 pb-14 text-white sm:px-6 md:pb-20">
          <h2 id="moment-heading" data-reveal className="max-w-[13ch] font-display text-[clamp(2.75rem,7.5vw,6.5rem)] leading-[0.9] font-extrabold tracking-[-0.045em] text-balance">
            don&apos;t watch it on someone&apos;s story.
          </h2>
          <p data-reveal style={{ "--i": 1 } as React.CSSProperties} className="mt-5 max-w-[38ch] text-[17px] text-white/85">
            Plans change, exams move, friends bail. Their spare is your whole night.
          </p>
          <div data-reveal style={{ "--i": 2 } as React.CSSProperties} className="mt-7">
            <ButtonLink href={signedIn ? "/tickets" : "/sign-in"} size="lg" variant="dark" className={BIG}>
              Find tickets <ArrowRight className="size-5" aria-hidden />
            </ButtonLink>
          </div>
        </div>
      </section>

      {/* Questions: heading on the left, one clean list on the right. */}
      <section aria-labelledby="faq-heading" className="mx-auto grid max-w-[1200px] gap-8 px-4 py-16 sm:px-6 md:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] md:gap-14 md:py-28">
        <div>
          <h2 id="faq-heading" data-reveal className={`${H2} md:sticky md:top-10`}>questions, answered</h2>
        </div>
        <div className="border-b border-border">
          {FAQ.map((f, i) => (
            <details key={f.q} open={i === 0} data-reveal className="faq-item group border-t border-border">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 [&::-webkit-details-marker]:hidden">
                <span className="font-display text-[clamp(1.15rem,2.2vw,1.5rem)] leading-tight font-extrabold tracking-[-0.025em] text-ink">{f.q}</span>
                <span aria-hidden className="faq-plus grid size-10 flex-none place-items-center rounded-full border border-border text-xl leading-none text-ink group-hover:bg-raised">
                  +
                </span>
              </summary>
              <p className="max-w-[60ch] pb-6 text-base leading-relaxed text-ink-soft">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* One closing ask, with the live count. */}
      <section aria-labelledby="closing-heading" className="mx-auto max-w-[1200px] px-4 pb-16 sm:px-6 md:pb-28">
        <div data-reveal className="relative overflow-hidden rounded-[32px] bg-accent px-6 py-12 text-center text-white sm:px-10 md:py-20">
          <span aria-hidden className="absolute -top-16 -right-10 size-56 rounded-full border-[18px] border-white/10" />
          <span aria-hidden className="absolute -bottom-20 -left-12 size-64 rounded-full border-[18px] border-white/10" />
          <h2 id="closing-heading" className="relative mx-auto max-w-[12ch] font-display text-[clamp(2.5rem,6vw,5rem)] leading-[0.92] font-extrabold tracking-[-0.04em]">
            your night.<br />your tickets.
          </h2>
          {totalTickets > 0 && (
            <p className="relative mt-4 text-[17px] text-white">
              <span className="num font-semibold"><NumberRoll rollIn text={String(totalTickets)} /></span> {totalTickets === 1 ? "ticket is" : "tickets are"} up right now.
            </p>
          )}
          <div className="relative mt-8 flex justify-center">{cta}</div>
        </div>
      </section>

      </main>
      <SiteFooter year={new Date().getFullYear()} />
    </div>
  );
}

const LANDING_PARTS = new Intl.DateTimeFormat("en-IN", { timeZone: TIME_ZONE, weekday: "short", day: "numeric", month: "short" });
/** ["Sat", "12", "Dec"] in campus time, for the small date blocks. */
function landingDate(d: Date): [string, string, string] {
  const parts = LANDING_PARTS.formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return [get("weekday"), get("day"), get("month")];
}
