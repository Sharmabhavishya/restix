# ResTix build log

Persistent progress for the build described in the master prompt (CampusTix spec, product named
ResTix). Update after every milestone; newest log entries last.

## Environment (2026-10-27)

- Windows 11, Node 24.22, npm 11.19, git 2.55, Chrome stable. No Docker, no local Postgres,
  no Supabase CLI.
- Next.js 16.4.3 (App Router, Turbopack), React 19.3, Tailwind v4, TypeScript 5.9.
- Local database: PGlite 0.5.10 (Postgres 18 in WASM) over the wire protocol via pglite-socket
  0.2.13: the same `postgres` driver and migrations run locally, in tests and in production.
- Skills used: taste-skill (direction dealt, docs/DESIGN.md), impeccable craft floor (its
  launcher was blocked by the permission classifier, so the reference was read directly),
  model routing (Sonnet subagents for the Next 16 doc digest and the legal pages; an Opus
  subagent for the independent security review).

## Decisions

| Decision | Why |
| --- | --- |
| Name ResTix | Requested by the owner (spec's working name was CampusTix) |
| Gen Z voice, plain where it matters | Owner request; safety, money and errors stay exact |
| App tables in private `restix` schema | Unreachable through Supabase's Data API with the public key |
| Direct Postgres + `asUser` (role `authenticated` + claims) | RLS as a second layer; one driver everywhere |
| Cache Components off | Nearly every page is per-user; simpler to maintain |
| Contact via inquiries, seller shares contact on accept | No public numbers, no chat to moderate |
| No payment code | Spec |
| No evidence uploads | Not needed for the workflow; avoids storing ticket/receipt images |
| Dev sign-in behind AUTH_MODE=dev; refused in production builds and on Vercel | Full local testing without Google credentials |
| E2E against the production build with system Chrome | Tests what ships; no browser download |
| Nonce CSP from the proxy; legal/404 pages rendered per request | No inline scripts allowed |
| Moderation scoped per college in the DB | Multi-college ready without cross-college power |
| Deployment guidance flags Vercel Hobby's commercial-use wording | Listings "advertise the sale" of tickets; confirm before launch |

## Definition of done (status)

- [x] Runs locally with documented instructions (README)
- [x] Production build succeeds
- [x] Google OAuth implemented; exact manual configuration documented (not exercised: no credentials)
- [x] Institutional domain enforcement on the server, every request
- [x] Unverified/disallowed users can't bypass protected operations (app + RLS, tested)
- [x] Sessions and permissions handled (getClaims, httpOnly cookies, sign-out, guards)
- [x] Browse eligible events and listings
- [x] Create, edit, pause/resume, mark sold/unavailable, delete own listings
- [x] Wristband listings (in-person handover enforced)
- [x] Expiry and availability states (effective status on read + daily job)
- [x] Contact without payments
- [x] Event transfer policies respected (app + DB triggers)
- [x] Reporting and moderation (queue, actions, audit log, appeals)
- [x] Admin dashboard access controls (admin-only analytics, moderator pages)
- [x] Analytics from real recorded events; sample data excluded
- [x] Metric definitions and limitations documented (docs/ANALYTICS.md)
- [x] RLS and grants reviewed and tested (53 integration tests; independent review)
- [x] Private uploads: not implemented (documented)
- [x] Responsive layouts inspected (desktop + phone E2E, screenshots)
- [x] Accessibility tested (axe on 22 pages, keyboard tests); manual screen reader pass pending
- [x] Lint, typecheck, tests, build run and documented (docs/TESTING.md)
- [x] No known unresolved critical/high security issues
- [x] Documentation matches implementation
- [x] Deployment instructions complete (docs/DEPLOYMENT.md)
- [x] No fake users/metrics/verification claims; fixtures labelled "Sample data"
- [x] Remaining defects and manual steps documented (below, SECURITY.md, DEPLOYMENT.md)

## Known limitations / next actions

1. Exercise real Google sign-in on a Supabase project (DEPLOYMENT.md sections 2-5).
2. Confirm hosting terms (Vercel Hobby commercial-use question) before launch.
3. Institutional review of privacy and terms templates.
4. Manual screen-reader pass (NVDA/VoiceOver).
5. Optional: email notifications for new requests (needs a provider; not built, no claims made).
6. Event requests from students: built 2026-10-27 (see the log).
7. Analytics are deployment-wide if more than one college is added (see SECURITY.md).

## Log

- Scaffolded Next 16; pinned PGlite pair. Init migration with RLS; fixed three self-review gaps
  before testing (profile status self-edit, report priority spoofing, seller inquiry abuse).
- Unit tests 61 -> 95; RLS integration tests 28 on first run.
- Server modules (listings, inquiries, moderation, events, metrics) + flow tests; caught a
  camelCase bug in sign-in completion via a new returning-user test.
- Full UI: design tokens, wristband component, app shell, all student and moderator pages,
  landing page (one-motif direction), legal pages (Sonnet subagent), error pages, SEO files.
- Found in the browser: viewer fields undefined (camelCase), lost sign-in return path (fixed
  via proxy header), IST date parsing bug (fixed + tests), tints too close (fixed).
- Playwright E2E against the production build; found and fixed a KPI/chart inconsistency
  (sample data counted in one, not the other).
- axe accessibility scans: fixed one serious label mismatch; 0 violations on 22 pages.
- Independent security review: 1 High (open redirect), 5 Medium, 7 Low, 3 Info. All fixed with
  regression tests; hardening migration added. Then a nonce-based CSP with zero violations.
- Lighthouse (mobile, prod build): 94-98 performance, 100 accessibility and best practices.
- Phone review via headless screenshots: fixed landing hero overflowing 390px (grid track
  min-width), FAQ tabs overlapping cards, 44px touch targets; strengthened the phone E2E to catch
  clipped text even when overflow is hidden.
- Found my own UI promising a feature that didn't exist ("report a missing event"): built event
  suggestions (migration, RLS, student form, moderator queue, 3 integration tests).
- Landing: credited open-licence fest photos as one band under the hero (to be replaced by the
  owner's own concert photos), aligned safety tiles, a scroll-driven tape strip, a sticker.
- UI pass for a Gen Z feel: six event tints, bigger titles and filled count tiles, hover lift on
  bands, a dropped-band empty state, greetings, a "next up" countdown card in the sidebar.
- Found in dev: the persistent local DB had missed two migrations (pages 500'd); applied them.
- Bargaining (owner request): `offers` table with RLS and triggers (one open offer, never above
  asking or face value, only the other side accepts, agreed price only via an accepted offer),
  counters and deals in the inbox, an optional opening offer on the request. 6 integration
  tests (mostly attacks) and an E2E.
- WhatsApp hand-off (owner request): seller's number stored separately and only shared on accept;
  the buyer's button opens a chat with the message pre-written; sellers get a group-chat post.
- Watermark (owner request): `npm run photos` stamps the ResTix mark on the owner's photos and
  strips EXIF/GPS. Tested on pixels and metadata.
- E2E server now uses one DB connection: PGlite is one session, and concurrent transactions
  through the pool occasionally interleaved (`UNSAFE_TRANSACTION`). Real Postgres unaffected.
- axe caught two new contrast failures (tape strip text past its background; 85% white on the
  accent tile); fixed.
- Live wristband preview on the sell form. Phone check found /sell 476px wide at 390 (grid track
  min-width); fixed there and on three other detail grids; the phone E2E covers more pages.
- Owner's own concert photos and clips replace every borrowed picture (credits gone): hero band
  cut from a clip, a band of four photos, a full-width moment, clips on the closing line and
  sign-in, photos on the 404 and welcome pages. Found the baked watermark being cropped off by the
  layout: crops now anchor bottom-right and the importer can pre-cut (`@16x9,0.4`). Found the video
  becoming the LCP: poster is now a real priority image and clips load after the page.
  Lighthouse briefly showed 500s and 95/96 scores: a stale `next start` from an earlier session
  was still holding the port with an old build; re-measured on the right server (table in TESTING).
- New mark (owner: the band-and-tab logo read as something else): a tilted ticket stub with a
  smile and a sparkle, lowercase "restix", new favicon, link preview, watermark (photos and
  posters restamped). New footer with the giant cropped name. CSS-only motion; the scroll reveal
  script was replaced by scroll-driven CSS. DM Sans now loads as one variable font, not four
  weights. next.config: fewer image sizes, WebP only, month-long cache (free-tier transformation
  quotas), long cache for /media.
- Lighthouse measured 86-90 after this and looked like a regression. Checked properly: rebuilt the
  previous commit on the same machine and it also scored 89-91 (the machine got slower since the
  93-94 reading). The real cost found on the way: keyframes on individual transform properties
  repainted every frame; moved to `transform`, paint per load 248 ms -> ~95 ms. Also found a
  leftover in-memory test database still running from an earlier E2E run; stopped it.
- "Open to offers" search filter and band label; offers waiting on you count in the inbox badge
  ("Things to answer"); the agreed price pops in once.

### 2026-10-27: formats, deals, saves, event requests, new brand

- **Ticket formats:** wristband, paper, QR e-ticket, email, app transfer, pass or lanyard, token
  or coupon, other. Old `digital` rows became `qr`; old links and forms with `digital` still work.
  A constraint (`ticket_listings_handover_fits_format`, `NOT VALID`) ties physical formats to
  in-person handover and `app` to digital transfer. The quick listing form omits handover and the
  server picks `defaultHandover(format)`.
- **Multi-ticket deal:** optional `bulk_min_quantity` (2-10, not above quantity) and
  `bulk_price_paise` (below the asking price), both or neither. Sellers can edit them; a
  restricted seller can't. Buyers see the per-ticket deal price once they pick enough tickets.
- **Saved listings:** `saved_listings` table with RLS (own rows only; insert only for active
  listings you can see that aren't yours). 100 per user, rate limit `save` 120/hour, analytics
  event `listing_saved`, "Saved" filter on `/tickets`.
- **Price tiers and good-deal alert** (`src/lib/deal.ts`): steal, good, fair, high, steep against
  face value, or the median of live listings of the same ticket type when there are at least 3.
  "What I paid" is never used. "Good deals" filter on `/tickets`.
- **Events and resale rules:** students only see events that are `allowed` or `face_value_only`.
  New events default to `allowed`; restrictions and the policy source are optional and set by
  moderators in a collapsed section of the admin event form. Resale-policy pills and panels were
  removed from student pages.
- **Event requests:** students can add a missing event (name, start, venue, kind, details) from
  `/sell` or `/events`. Moderators see them in `/admin/events` and can "Approve & publish"
  (creates the event as sent, resale allowed, with a "General" ticket type, logged as
  `create_event`), "Edit first" (prefilled new-event form that links the request on save) or
  "Decline". The nav shows a count of open requests.
- **Brand and design:** new wordmark logo (Bricolage Grotesque 800, tilted ticket as the dot of
  the i), no monogram, lone-ticket favicon, Bricolage for headings and DM Sans for body. Ticket
  cards draw each format as its own shape. Deep-green buy button. `MotionRoot` reveals sections in
  every browser; the tape strip is a ticker. Details in docs/DESIGN.md.
- **Watermark:** `scripts/watermark.ts` now composites the wordmark image
  (`scripts/assets/watermark.png`) bottom-right; `stamp: false` makes clean copies, used for video
  posters. Photo captions were removed from the landing page.
- **Copy** no longer names a college or an email domain in student-facing text.
- **Forms:** the listing form is three steps (event, kind of ticket, how many and price) with
  collapsed optional sections. The buy box is a quantity stepper with a live total and one green
  "Request this ticket" button; note and offer are optional.
- **Private until accepted (WhatsApp handoff):** the core promise. Nobody's number is visible
  while listing or asking. When a seller accepts, the seller gets "WhatsApp {buyer}" and the buyer
  gets "WhatsApp {seller}", each opening a chat with a written first message (tickets, event, the
  agreed or deal price with total, a next step that fits the ticket format) signed "Sent via
  ResTix". Buyers choose on the request whether the seller gets their number and can add one
  there. Migration `20261027080000_whatsapp_handoff.sql`. The "share in your WhatsApp groups"
  link was removed. The promise is stated in the hero, tagline, ticker, safety tiles, how it
  works, FAQ, sign-in and sell pages.
- **Event posters and covers:** moderators can upload a cover in the event form (shrunk in the
  browser, re-encoded and checked on the server, stored in `event_covers`). Events show as
  posters: the cover when there is one, otherwise a bold gradient in the event's colour with
  the kind of event set large, a date stub, and a green "tickets from ₹" chip. The event page
  opens with a full-width poster; listing pages carry the cover as a banner. Migration
  `20261027090000_event_covers.sql`.
- Tests added: `src/lib/deal.test.ts`, `tests/integration/formats-deals-saves.test.ts`,
  `tests/integration/covers.test.ts`,
  `tests/integration/handoff.test.ts`, new cases in `src/lib/whatsapp.test.ts`,
  `src/lib/validation.test.ts`, `tests/integration/suggestions.test.ts`, `tests/integration/rls.test.ts`,
  `tests/e2e/access.spec.ts` and `tests/e2e/bargain.spec.ts`.

### 2026-10-27 (later): speed, debugging, wants, trust, price drops

- **Debugging:** a crawler signs in as a visitor, buyer, seller and admin and follows every
  same-site link, recording server errors, console errors and phone-width overflow. Fixed: the
  sign-in page and the admin audit table ran off phone screens; very long unbroken event names
  pushed titles off screen. Worst-case data (120-character names, Hindi and emoji, ₹1,00,000,
  10 tickets, long notes) was loaded into the dev database and checked on phone screenshots.
  Found that `.env.local` let the dev server open 4 connections to the single-session local
  database, which interleaves queries ("portal does not exist") and can hang requests; local
  `DB_POOL_MAX` is now 1 and `.env.example` says why.
- **Speed:** zod no longer ships to the browser (the report form imported the validation module;
  report reasons moved to `src/lib/report-reasons.ts`), cutting about 120 KB from listing pages.
  `(app)/loading.tsx` shows a skeleton the moment someone navigates and lets Next prefetch up to
  it; measured on a production build, the URL changes in about 50 ms after a click. Trade-off:
  inside the signed-in app a missing listing or event now answers 200 (the skeleton has already
  streamed) with the not-found page and a `noindex` tag; public missing pages still return 404. The sidebar
  and the filter menu use small dedicated queries (`nextUpEvent`, `eventOptions`) instead of the
  full event list, and the browse counts skip the going-rate calculation unless "Good deals" is on.
  Page titles use the display font.
- **Features:** "I want a ticket" on event pages (counts shown on posters and to sellers in the
  sell form; never names), seller track record on listings (handovers confirmed by both sides,
  typical reply time), price-drop badges ("↓ was ₹X" for a week), and "More for this event" on
  listing pages. Admin ticket types are now an editor with one-tap presets and a row per type.
- **Bargaining:** on by default for new listings (sellers can untick it). It stays out of the
  way until wanted: buyers see "Don't like the price? Make an offer", sellers "Counter offer".
- **WhatsApp numbers:** fields show a fixed +91; numbers from abroad still work with their own +code.
- Tests added: `tests/integration/signals.test.ts`; e2e updates in `journey.spec.ts` and
  `bargain.spec.ts`.

## Pre-launch pass (3 November 2026)

Five simulated roles (new and power sellers, buyers and hagglers, moderators, an admin, a
scammer, phone-first and keyboard-only users) used the production build; about 30 problems were
found and fixed. Highlights:

- **Rules and safety:** broader contact-detail detection (spelled-out digits, handles, links, UPI
  ids) with ReDoS tests; a seller can't accept more tickets than the listing has; a request closed
  unanswered by a sale can't record a handover; "was ₹X" markdowns only count a price that was
  live for a day (`price_set_at`, migration `20261103090000`); reinstating a student resumes
  their paused listings; appeals need something to appeal.
- **Forms:** event forms have one-tap day, time, end-time, kind and venue pickers
  (`src/components/event-fields.tsx`, `src/lib/quick-dates.ts`), a live check of the web address,
  and a warning for past dates. After a failed submit the first problem is scrolled to and focused
  (`useFormFeedback`) and ticked options are restored. The Sell form saves a draft on the device,
  offers it back, and shows what others ask for the same ticket (`marketHint`, two or more needed).
- **Moments:** request-sent confetti and next steps, a sticky "Request" bar on phones, relist and
  "list another like this", confirm before marking sold, an in-app alert on Events when a wanted
  event has tickets.
- **Sharing and install:** `/e/<slug>` is a public page for one upcoming real event (no sellers,
  no listings, never a sample event, not indexed) with its own preview image; Share buttons use it.
  A web manifest and icons let students add ResTix to the home screen.
- **Admin:** reports on one listing or account show as one row with a count.
- **Touch:** every control on phones measures 40px or more (logo link, small buttons, chips).
- Free (₹0) tickets are deliberate and stay "Steal"-tagged; "from ₹0" is allowed.
- Not built, on purpose: auto-hold after N reports (three accounts could take a rival's listing
  down) and push or email alerts (no messaging provider is set up).
- Test-only: the dev sign-in limit is 120 per 10 minutes so the full e2e run doesn't trip it.

## Forms feel pass (3 December 2026)

Goal: fewer things to type, more to tap, and a live answer to every choice. Two research agents
fed this pass (one read Apple HIG, NN/g, Baymard, MDN/caniuse and Emil Kowalski's animation notes;
one audited every form input in `src/`). Server contracts are unchanged: every field posts the
same name and format as before, and the server still checks every value.

- **Time wheel:** an iOS-style day / hour / minute / am-pm picker (`src/components/ui/wheel.tsx`,
  `date-time-wheel.tsx`, pure helpers in `src/lib/wheel-time.ts` with unit tests). Scroll-snap
  drums, rows tilt by their distance from the middle, the value commits when scrolling settles
  (`scrollend`, or a 140 ms pause where that event is missing), a 4 ms vibration tick on phones
  that support it (Android Chrome; iOS ignores it). It appears under the real `datetime-local`
  input once a date is set and follows chips and typing both ways. The wheel is `aria-hidden` and
  out of the tab order; the labelled input stays the path for keyboards, screen readers and tests.
  Used on event start / end (admin and student suggestion) and the listing's "take down at".
- **Take-down shortcuts:** "Day before, 8 pm", "3 hours before", "When it starts" (only the ones
  still ahead) and "When it ends" (clears the field, the default). The wheel's days stop at the
  event's close.
- **Sell form:** quick price chips (face value, 10% and 20% under, typical asking price), a price
  meter from 40% to 150% of face value with bands that follow `src/lib/deal.ts`, step numbers that
  turn into checks, and a 3-segment progress count beside the preview. The ticket count uses a
  numeric text field (no scroll-to-change). The "people are looking" line lost its emoji (house
  rule).
- **Offers:** one-tap "5% / 10% / 15% off" under the buyer's offer field and the bargaining field;
  "Meet halfway" when answering the other side's offer. All stay at or under the asking price.
- **Checked:** typecheck, lint, 330 unit + integration tests, production build, 34 e2e tests
  (axe in light and dark included). Seen in the browser at desktop and 375 px: chips, meter,
  checks, wheel to input and input/chip to wheel, no horizontal overflow, no console errors.
- **Not checked:** the wheel on a real iPhone. WebKit has open reports that mandatory scroll-snap
  can cut flick momentum (bugs 243582, 253195); if it feels sticky there, switch the drums to
  `proximity` snapping and snap in JS on settle.

### Polish pass 2 (same day): alignment and motion

- **Alignment:** every ticket shape now has the same lead column (its own mark for pass, token
  and app; a small kind-of-ticket tile for the rest), so titles line up down any list. The email
  stamp sits at the right like every other price. Sell-form kind cards are top-aligned with equal
  height. Ticket lists share one gap. The loose "▾" characters are lucide chevrons. The sell
  preview's stand-in date is a week from today, not a fixed past date.
- **Motion (CSS, transform/opacity, all behind reduced motion):** prices roll like an odometer
  (`src/components/ui/number-roll.tsx`, no script; listing price, request total and count tiles
  also roll up on arrival via `@starting-style`); chosen chips and options give a springy press
  back (`chip-pop`, `opt-pop`); ticket lists rise in one after another (`rise-list`, max 400 ms
  delay); page titles and empty states rise in (`page-head`); the sell preview flips when the kind
  of ticket changes; going live shows confetti on the listing page.
- **Checked:** typecheck, lint, 330 unit + integration tests, build, 34 e2e (axe light and dark).
  A 30-visit phone probe of an event page found no text off screen.
- **Found on the way:** one `next build` produced a stale CSS file (JS new, CSS from the previous
  build) and the phone test failed on it once; a clean rebuild fixed it. If a style looks missing
  in e2e, rebuild before you debug.

### Request panel on phones (same day, owner feedback)

- **WhatsApp:** the checkbox became a switch row (a real checkbox with `role="switch"`, so the
  form and tests are unchanged): WhatsApp icon, the promise, and the switch on the right. The
  number field sits full width under it, not indented. `PhoneInput` (also on Account) is a 48px
  box with a "+91" tile, groups Indian numbers as you type ("98765 43210", `src/lib/phone.ts`
  with tests), shows a lock until the number is complete and a green check after. The number rule
  (`normalizeWhatsapp`) moved to `src/lib/phone.ts` so the field doesn't ship zod; validation.ts
  re-exports it.
- **Offer:** a full-width row opens it; the field is full width with a large rupee amount; the
  5/10/15% chips are three equal tiles; the hint says live how far under the price the offer is
  (or that it's above the price).
- **Seller block:** avatar aligned to the name, "Joined Dec 2026 · 8 live listings" without
  awkward wraps, and the verified / track-record facts as one row of pills with icons (the old
  "✓" and "⚡" characters are gone).
- **Checked:** typecheck, lint, 333 unit + integration tests, clean build, 34 e2e (axe light and
  dark); seen at 375 px dark and 1280 px light.
- **Dev note:** Turbopack twice served a `globals.css` one edit behind (dev and build). If a new
  rule seems missing, touch the file or `rm -rf .next` and rebuild.

### Ticket card rebuilt (same day, owner request)

- First a softer horizontal card, then (owner: "unsymmetric" on phones, "doesn't cover the
  area") a vertical ticket on every screen, with ticket lists as a two-column grid from `md`.
  Details in docs/DESIGN.md, "Ticket card". No facts removed; the kind of ticket is now a visible
  chip and the corner mark. Honest nudges only: face value struck through when the price is
  lower, a countdown chip within a week, the deal badge on the stub.
- The save heart moved inside the card (`save` prop); `aside` now sits under the card, and the
  "N requests" pill on My listings shows on phones too.
- The sell form's preview no longer sticks to the top (the taller card would cover the form), and
  lost its blur (house rule).
- Landing copy now says each kind "carries its own mark" and steals "get a badge", to stay true.

## Phone test pass (4 December 2026)

Four simulated students (first-time seller, bargain hunter, brand-new visitor, a buyer and seller
closing a deal) used the app on a Pixel 7 profile in headless Chrome; a fifth agent checked their
findings against NN/g, Baymard and GOV.UK guidance. Two reports of "the sticky Request bar sends
the request" were false: their scripts tapped the form's own submit button (same label); a real
tap on the bar only scrolls (re-tested).

- **Phone showed pages but nothing responded (owner report).** `next dev` blocked its scripts
  for any origin other than localhost, so a phone on the Wi-Fi got no JavaScript: no menu, no
  buttons. `next.config.ts` now allows this machine's own private network addresses in dev
  (`allowedDevOrigins`, read at start-up; production ignores it). Re-tested through the LAN
  address in a phone browser: menu, chips, heart, filters, offer chips, switch, wheel all respond.
- **Price slider:** the sell form's price meter is now a slider (pointer events, ₹10 steps, arrow
  keys; `role="slider"`). Touch drag to 80% of the bar set 128% of face value; a tap at 30% set
  the matching price; typing moves the thumb. Capped events stop at face value.
- **Forms:** rupee fields drop anything but the number as you type (`cleanRupeesTyping`, tests:
  "700rs" → 700); no fake-value placeholders in price, offer or counter; error texts say "Type
  the price as a number, like 700"; the event search stays shut when an error moves focus to it
  (so the error is visible); the welcome "tick this" error clears on tick; the prefilled note is
  selected on first tap so typing replaces it; an offer above the price turns its hint red as
  you type; counter chips sit above the field.
- **Sell form:** the eight ticket-kind cards are compact 4×2 tiles with the chosen one's
  description underneath (price is about a screen higher).
- **Add an event:** name, when, where up front; kind, ticket type, levels and a note under "More
  details". Date chips add "This Fri" and "10 pm"; the wheel's day column is centred. One name
  everywhere: "Add an event".
- **Find tickets:** a "Cheapest first" chip; "More filters" no longer stays open after applying;
  "Did you mean …?" for typos (`src/lib/did-you-mean.ts`, tests); greeting no longer shows a
  filtered count as the total; results count says listings; filled heart on the active Saved chip.
- **Deals:** the inbox is always "Inquiries" with a number badge (also on the phone menu button);
  a price agreed before the seller accepts reads "Price agreed · waiting for X" / "your move";
  after the seller marks a handover done on a live listing, a line links to "mark the listing
  sold"; "Add a WhatsApp number" is a link; listing pages say "fixed price" when there's no
  bargaining.
- **Owners:** "Change price" and "Manage" at the top of your own listing; My listings shows Live /
  Paused, when it comes down, when it was listed, and a "Change price" link per card.
- **Polish:** cancelled events sink to the end of Events; rolling prices no longer gap between
  digits (measured within 1px of plain text); landing hero copy is two short sentences and phone
  section padding is smaller (page 490px shorter, no empty band).
- **One-tap accept (owner said yes):** a seller with a WhatsApp number saved gets one green
  button on a waiting request: "Take ₹X & share WhatsApp" (their open offer), "Share WhatsApp ·
  confirm ₹X" (after the buyer took the seller's counter), or "Say yes & share WhatsApp". It uses
  the existing accept path, which already agrees the open offer in the same transaction; the
  button says what happens before the tap, and nothing is shared without the seller's tap. The
  duplicate "Take" inside the bargaining box is hidden for them. "Reply with a note instead" opens
  the old form; sellers without a number keep "Accept & share contact". e2e updated.
- **Landing hero on phones:** a full-width main button with two equal buttons under it ("How it
  works", "Add an event"), the three promises as even pills, and the live exchange rows rebuilt
  as small tickets (date block, full event name on up to two lines, sample tag beside the time,
  a stub with a rolling "from ₹X"); a big rolling live-ticket count; rows rise in and link to the
  event. Less side padding inside the panel on phones; the sticker no longer covers the count.
- **Sold after the last handover:** when the seller records "Done, ticket handed over" and their
  handed-over requests cover every ticket on a live or paused listing, the same transaction marks
  it sold and closes its waiting requests (as "Mark sold" does). The buyer's word alone never sells
  it; "didn't happen" never does; a listing with tickets left stays live. Tests in
  `tests/integration/handoff.test.ts`.
- **Finished requests fold:** declined, withdrawn and closed requests, and accepted ones where
  both sides recorded the handover, sit under "Done · N" as one line each (event, who, outcome,
  agreed price); tap to open the full card. One-sided records stay open so the tap is confirmed.
- **How it works, rebuilt:** four story-style step bars beside a phone that plays the real flow
  (sell with the price slider and chips, requests with an offer, "Take ₹550 & share WhatsApp",
  handed over and sold). Plays while on screen, tap to jump, no autoplay with reduced motion
  (`src/components/how-it-works.tsx`).
- **Ticket showcase:** it did play on its own (the owner's phone wasn't running scripts, see
  above), but with one card shape the slides looked alike. The stage now takes each example's
  tint and a big medallion of the ticket kind pops in per slide.

### Homepage trim (same day, owner: "repeated and clustered")

- Removed the repeats: the hero promise pills (the tape and the safety tiles say it), the
  four-photo grid and the closing video (one crowd photo now, plus the hero clip), and the
  uppercase topic labels on the questions (house rule: no eyebrows).
- New order: hero → tape → how it works → ticket kinds → safe by default (four even tiles, one
  icon badge each) → the photo moment (with the "plans change" line) → questions (heading left,
  list right on desktop) → one closing card with the live count.
- Page height on a phone 7,804 → 5,986px; on desktop 7,193 → 5,676px. Checked in light and dark.

## Overnight review pass (10–11 December 2026)

Four hunters (security, logic, phone design, speed) worked in parallel; a critic agent then
challenged every design and speed proposal (kept, changed or dropped each, with evidence);
three builders implemented the approved list on separate files; a second hunter re-tested.

**Security (all reproduced first, now tested)**
- Accepting a request now names the offer the seller saw (`shownOfferId`); if the buyer swapped
  in a lower offer before the tap, it is refused. (Was: a ₹585 offer swapped to ₹100 got agreed.)
- `npm run dev` binds 127.0.0.1. Over Wi-Fi anyone could use the dev sign-in as the admin and
  export accounts; phone tests now use `npm run dev:lan` on a trusted network only (README).
- Auto-sold counting moved after the row lock (no lost update when two taps race).

**Logic**
- Offers on a request that qualifies for the multi-ticket deal are capped at the deal price
  (migration `20261210090000_offer_cap_bulk.sql`); "Meet halfway" and chips use the per-ticket
  price for that request.
- A seller's "handed over" takes those tickets off the listing (sold when none are left), so
  cards, counts and the buyer's maximum stay true; "didn't happen" frees promised tickets;
  requests on ended listings can't be accepted; edits can't drop below promised tickets; an empty
  take-down on edit means "when the event ends" again.
- /inquiries keeps a closed-after-yes conversation open until you record how it went; offer
  buttons hide when the listing isn't live; the landing count covers all upcoming events.

**Speed (measured on production, Pixel 7, Fast 3G, 4x CPU)**
- Clips re-encoded to 30 fps without audio: 4.12 → 2.48 MB; no clip at all on 2G/3G.
- Live dot animates transform/opacity on `::after` (was a box-shadow repaint, ~14x idle work);
  ~380 wheel rows no longer get their own compositor layer; the proxy skips media and fonts.
- One `set_config` statement per transaction, nav counts in one query, the expiry sweep runs
  after the response, ticket-card prices are plain text (39 fewer DOM nodes per card) except the
  live sell preview.

**Design**
- Sell form errors clear as soon as you fix the field; flat event posters (no gradients, glass
  or shadows); calm tinted selected count tiles; accessible offer chips in dark mode; owner
  listing header wraps on small phones; loading skeleton matches the ticket grid; landing safety
  tiles are a list; no eyebrow labels or 01/02 numbering left; display font on /welcome and 404.

**New**
- "For 2+ / 3+ / 4+" group filter on /tickets (`?n=`).
- "Add to calendar" (.ics) on real event pages (`/e/<slug>/calendar.ics`, same public rules as
  the share page).

**Dropped by the critic (with reasons in the run notes):** a sweep of all dark buttons, a
listing-header redesign, custom filter pickers, inline CSS, an RLS rewrite, a price sparkline
(no price history: it would invent trends), a story share card.

**Second hunt (11 Dec, after the fixes):** six new problems, all fixed and tested:
- The handover stock change failed in three cases (a deal bigger than the tickets left, an event
  that started or was cancelled, a restricted seller). It now runs in a savepoint: the record
  always saves; a deal that no longer fits is dropped; a handover that couldn't change the stock
  keeps its tickets counted (no overcommit).
- Accepting on a cancelled event is refused; on ended listings the inquiry card offers only
  Decline; `/api/track` accepts an Origin matching the request Host (127.0.0.1 in dev).
- Found while fixing: the raw `SAVEPOINT` + `catch` pattern never recovered with postgres.js, so
  account deletion would fail where the sign-in record can't be deleted, and reinstating a seller
  failed if one paused listing couldn't come back. Both now use `tx.savepoint`.
- Seller reply counts include yeses that were later closed (migration `20261211090000`).

**Third hunt (11 Dec):** six more, all fixed and tested (363 tests):
- Round 2 closed a request once its handover came off the stock. That folded the seller's card
  away before they saw the result, removed the seller's contact and the "said yes" notice from
  the buyer, let the buyer send a second request, and hid the reply badge. Requests now stay
  accepted; the seller record carries `stock_released` (migration `20261211100000`) and the
  promised count reads it. The seller's card says how many tickets the listing now shows.
- Reinstating a seller left all listings paused if one couldn't come back; restricting a seller
  with a listing on a cancelled event failed with "Write a reason". Listings now change one by
  one in savepoints, and only the reason's own length rule shows that message.
- Seen in the browser (Pixel 7): seller card after "handed over", buyer card and listing page.

**Fourth hunt (11 Dec):** three more, fixed and tested:
- A buyer could withdraw a request after the seller recorded the handover, which erased it from
  the seller's track record. Once either side records an outcome the request can't be withdrawn
  and its offer buttons go away.
- Moderator reasons of 501–1000 characters failed with "Write a reason of at least a few words"
  (profile and listing reasons hold 500). Those now keep the first 500 characters; the audit log
  keeps the full reason, and only its own length rule shows the "write more" message.
- On a restriction, a listing on a cancelled or ended event (can't be paused) now closes as
  `unavailable`, so un-cancelling the event can't put it back on sale.

## More colleges: 23 IITs and 3 BITS campuses (14 December 2026)

- Email rule: `ALLOWED_EMAIL_DOMAINS` takes domain families (`*.iitm.ac.in` = the institute
  domain and addresses under it, such as `smail.iitm.ac.in` or `kgpian.iitkgp.ac.in`). Alumni
  subdomains never match; families broader than one institute (`*.ac.in`) are refused.
- Migration `20261214090000`: `include_subdomains` on college domains, the 26 new colleges, and
  event slugs unique across colleges. Domains checked on the institutes' own sites and mail servers.
- Landing page: upcoming events from every college, each with its college; links go to the public
  share page. Sign-in page: the list of colleges you can sign in from.
- Public event page names the college. A signed-in student from another college stays on it with
  a plain note (before, they were sent to a "not found" page).
- Seed: looks for the dev college itself (the migration's colleges made it skip everything on a
  fresh database). New dev user Kabir S (BITS Goa) to check that colleges stay apart.
- Tests: 391 (new `colleges.test.ts` and domain-family unit tests).
- Not verified: a real sign-in from any IIT or BITS account (needs a student there and Google
  sign-in on production).

## Events open to other colleges, and a load test (15 December 2026)

**Open events.** Moderators choose who can buy for an event: own college only (default), every
college, or chosen colleges. Students who can see an event can also sell for it. A seller can
limit a listing to chosen colleges. Moderation stays with the host college. Migration
`20261215090000`; 12 integration tests (`open-events.test.ts`) and 3 RLS tests. Checked in a
browser (Pixel 7): the event form choice, the listing form choice, a BITS Goa student seeing an
SNU event opened to all colleges.

Found and fixed on the way: the event editor loaded any event the moderator could read (now only
their own college's); a moderator could not act on a listing by a student from another college
(moderation log took the user's college first); the first policy draft looped (listing policy
read the filter table, whose policy read listings) and then let everyone through the filter
(the filter rows were invisible to the viewer); fixed with security definer helpers.

**Load test.** No load balancer exists in the code: Vercel spreads requests over its instances
and Supabase's pooler shares database connections. What the app controls is query cost, number
of transactions per page, caching and hot rows. Test setup: production build, one Node server,
PGlite (single core, so absolute numbers are lower than Supabase) with 5,004 students, 306
events, 20,008 listings, 20,000 requests; 400 signed-in students mixed over the real pages.

| Function (as a student) | Before | After |
| --- | --- | --- |
| Browse /tickets | 1,105 ms | 26.5 ms |
| Word search + price sort | 4,939 ms | 26 ms |
| "Good deals" filter | 467 ms (after first fix) | 45 ms |
| Listing RLS over 11,437 rows | 90 ms | 8 ms |
| Landing page at 100 at once (HTTP p50) | 1,240 ms | 8 ms (cached) |

Fixes: going rate computed only for the page's rows (or once per group, materialized, for the
deals filter); `t.event_id = l.event_id` in the card join (the planner paired every event with
every ticket type); faster listing policy (migration `20261215100000`); /tickets in one
transaction with the total derived from the format counts; app shell in one transaction; the
expiry sweep check at most once a minute per instance (it wrote one shared row on every search);
landing, sign-in college list and shared event pages served from Next.js' data cache (30 s,
10 min, 60 s; event saves clear it at once). Throughput on the single-core test database rose
from about 38 to 50-56 requests per second with 0 errors at 10-100 requests at once.
Not measured: real Supabase/Vercel (needs the production setup), `/api/track` writes per view.

## Homepage additions (16 December 2026)

- A redesign from 15 Dec was rejected by the owner and removed. The look is the one in commit `bda6723`
  again (landing, sign-in, tickets, events, posters, cards, footer, colours).
- Added to it: a drifting wall of the official college logos (after a crossed-tape version was dropped), the big tick and two quiet sounds on real
  successes, the college list on sign-in, the buyer's default message visible before sending.
- Needs the owner: a name and contact email for "who runs ResTix".
- Three reviews (interface, motion, student and product) on 16 Dec. Done from them: account page rebuilt, drum
  date pickers, Back links, reading pages inside the app, past requests leave the badge, "₹X above face value" in
  words, host college in the listing header with an entry check, dead tickets greyed, select arrows fixed, motion fixes.
- Proposed, not built (owner decides): email alerts, buyer track record, "still have it?" check, entry rules on
  events, wanted posts with quantity and maximum price, ticket-to-listing morph, live preview on the admin event form.

## Alerts, trust features, sign-in and admin (16 December 2026)

- Next.js 16.5.2 (security), `npm audit` clean. New dependency: `nodemailer` (SMTP).
- Email alerts (off by default), college search and requests, entry rules, buyer track record, "still have it?",
  wanted quantity and top price with anonymous totals, ticket-to-page morph, sign-in and dashboard rebuilt.
- Fixed on the way: confirming a listing must raise its version (caught by a test).
- Not verified: sending through a real Gmail account (needs the owner's app password), and inbox or spam placement
  at each college.
- Before deploying: run the migrations, then set the variables in docs/DEPLOYMENT.md.

## Dark mode pass, event photos, inquiries and moderation (16 December 2026)

- Dark mode faults fixed (table in docs/DESIGN.md); E2E now runs dark by default, with a light axe run and a
  "no white slabs" check. The rule is in CLAUDE.md.
- Fixed: "Request your college" kept only the letters typed when the first search missed ("Mani" for "Manipal").
- 21 default event photos (4.9 MB before Next.js resizes them). Inquiries, queue pages and the student list rebuilt.
- Next: a light/dark switch on the account page (the owner wants it after dark mode is right).

## Event builder, colleges, pass codes, ticket pages (16 December 2026, evening)

- Fixed: the photo in the event form preview was not the photo that got saved, and a chosen file was lost after a
  failed submit. Fixed: Enter in the event request sent it with only a name. Start, place and kind are now required.
- Built: step-by-step event request, college picker, platform admins, live pass codes, share codes, new "how it
  works" screens, photo tickets, fuller listing page, white tape in dark mode.
- Verified: each code is read back by Chrome's barcode reader and opened as a second student.
- Not verified: scanning with a real phone camera against the deployed site (codes carry the deployed address).

Form audit and two reviews (same evening). Fixed:

- **Privacy:** a seller who unticked "Share my WhatsApp" and then hit a form error had the box ticked again, and the
  number was shared on the next try. Cause: React 19 resets a form after its action. All forms now use
  `src/lib/use-form-action.ts`, which stops that reset after an error. Covered by `tests/e2e/forms.spec.ts`.
- A lost connection replaced the page with the error screen and emptied the form. It is now an error on the form.
- Enter no longer sends any multi-field form (it published listings, and approved events from the note box).
- Ticket quantity can be typed; search keeps price, date and offer filters; errors sit beside their field; new events
  in the past are refused; "what you paid" is no longer filled in for the seller; "handed over" asks once.
- Homepage: sample tickets are out of the live count; the example sale adds up; each step fits a phone screen.
- The price scale takes its colours from face value.

Checks: 422 unit and integration tests, 39 browser tests, types, lint and production build.
Known limit: the homepage clips are 832x464 WhatsApp copies and look blocky when large. Sharper ones need the
original phone files.

## Ticket piles, sample fests, motion details (16 December 2026, night)

- /tickets groups by event: 12 events a page, up to 9 tickets in an open pile, the rest on the event page. Sorting is a
  menu above the list ("Cheapest first" moved there).
- `npm run db:samples`: 50 sample events with 206 tickets, on this computer only. The script stops for any other
  database host. Fest names and their colleges come from Wikipedia and snu.edu.in; dates, venues and prices are made up.
- Eleven motion details, listed in docs/DESIGN.md. Deleting and other final actions are now held instead of tapped twice.
- Checks: 423 unit and integration tests, 41 browser tests (new: `motion.spec.ts`), types, lint, build.

## Inbox, calmer piles (16 December 2026, late)

- Inquiries rebuilt as one inbox with the conversation beside the list. The two tabs are now filters; old links with
  `?tab=` still work and `?open=<id>` opens one deal.
- Piles open over the page instead of pushing it around. Magnetic button removed.
- `npm run db:samples` also adds 18 conversations for the two student test accounts, one per state of the inbox.
- Checks: 423 unit and integration tests, 42 browser tests (new: `inbox.spec.ts`), types, lint, build.

## Faster opening, events, selling, My listings, stall (16 December 2026, late)

- Opening a pile: /tickets went from 557 to 224 KB of HTML (tickets travel as data), raster work from about 218 to 65
  tiles. Production build at 4x CPU slowdown: no frame gap above 35 ms, the same for 2 tickets or 11.
- Removed: live pass codes (`/pass`, `pass-token.ts`, `pass.ts`) and their use of `asSystem`. New: `/s/<seller>`.
- Fixed on the way: a handover note typed in one step was lost in the next (found by a test).
- Phone walk on the production build (iPhone 15 size, touch, 4x slower CPU, 4G): sign in, browse, open, list with a
  hold, change a price, pause, answer. No errors, nothing wider than the screen.
- Not tested: a real iPhone or the iOS Simulator (this Mac has no Xcode), and Safari.
- `npm run mail:test -- <address>` checks the email account before it goes on Vercel.

## Emails redesigned (16 December 2026, night)

- A template made outside this repo was replaced. It read its logo from `public/` at start-up, a file that is not part
  of Vercel's functions, so pages that import the mail code could have failed there. The new pictures are drawn from
  files listed in `outputFileTracingIncludes` (next.config.ts), and an email still goes out, words only, if drawing fails.
- The desk's mail (reports, appeals, event and college requests, listing checks, the morning summary, site errors) goes
  to the sending account unless `ADMIN_ALERT_EMAIL` says otherwise.
- `restix.co@gmail.com` is the public contact (`src/lib/contact.ts`): footers and Account.

## Sign-in email (16 December 2026, night)

- After each Google sign-in the person gets an email: a welcome the first time, then "you signed in". It stops at 250
  emails a day in all, so the rest of the 400 stays free for requests and replies. The local dev sign-in sends none.
- Privacy page updated. `npm run mail:test -- <address> welcome` (or `signin`) sends one.

## Owner powers, missing students, emails (16 December 2026, late night)

- **Students looked missing.** The Students page shows a college admin only their own college, and the owner's live role
  was set before other colleges could join. The release step now makes the only admin the platform admin (every college).
- New page per student, `/admin/users/<id>`: tickets, requests and deals, reports, decisions, and every action. It never
  shows the words of a message. The platform admin can also make college admins, act on team members, their own tickets
  and reports about themselves, and delete accounts (name typed back, reason logged).
- **Emails.** Alerts were off until each person found the switch, so almost nobody got one. They now start on for new
  accounts; older accounts keep their choice. The first sign-in sends a real welcome email, later ones a short notice.
- **Old tabs after a release.** Their buttons failed with "Failed to find Server Action". An event now reloads the page
  by itself, and forms say to reload.
- The release log says whether the mail server accepts the sign-in, without sending anything.

## Phone pass (17 December 2026)

- Walked the app as a new student on a 390 px phone, once with many tickets and once with only the four real fests (what
  the live site looks like). Changes: thumb bar, shorter ticket page, one-screen joining, a useful empty ticket page, and
  "Coming up / be first" on the home page instead of "On the exchange right now / none yet".
- Every admin page opens on a phone without sideways scrolling.
- Not tested: Safari and a real iPhone.

## Control room and owner addresses (17 December 2026)

- `OWNER_EMAILS`: an address there signs in and runs the whole site from then on (also granted in the release step).
- `/admin/control`, platform admin only: pause selling, requests, joining or student emails, and a message on every page.
- On a student's page the owner can also change a price or number, delete a ticket, stop a deal, move a student to
  another college and remove a WhatsApp number. Each needs a reason and lands in the audit log.
- Left out on purpose: editing the audit log.
- New uses of `asSystem`: `owner.ts` and `site-settings.ts`. No signed-in role has these rights, so a policy bug can't
  hand them to anyone; the caller's role is checked in the same transaction.

## Conversations as proof (17 December 2026)

- `/admin/deals/<id>`, platform admin only: every message, offer, number and result of one deal with its time, printable.
  Each opening is in the audit log. The privacy page says so in one sentence, and no longer says that nobody else can
  see a shared number (admins always could).

## Speed, and the kinds-of-ticket card (17 December 2026)

- **Measured.** Server and database are both in Mumbai and the sign-in check is local (ES256), so the host was not the
  cause. Every page preloaded all its links: 40 to 56 extra requests a page. On the live site one request took 0.3 s, and
  with 50 at once the slowest took 1.7 s, because each one can start another sleeping server.
- **Changed.** `components/ui/link.tsx` replaces `next/link`: it preloads when a finger or cursor is on its way (the main
  menu still preloads). Extra requests per page: 10 to 12. Also: dashboard, students, a student's page and the app frame
  ask the database for everything at once; email and picture tools load only when used; a page seen in the last 30
  seconds shows at once when you go back (`staleTimes`).
- Not done: sending the role and the first query together in `asUser`. It saves a few milliseconds, and one test run in
  nine failed with it, in the code that decides who sees what.
- The kinds-of-ticket card has a photo of the night, the ticket, and the three moves in which it changes hands. The
  examples no longer say "already happened".

## Faster again, an outside audit, two more real fests (18 December 2026)

- Server: one-statement reads without BEGIN/COMMIT (`systemQuery`), the app frame asks its counts in one transaction,
  Analytics sends its questions together. Local signed-in pages: 14 to 37 database trips (was 19 to 43), 95 to 275 ms.
- Keep-warm: the release step schedules pg_cron + pg_net to call `/api/warm` and `/privacy` every 4 minutes.
- `vercel.json` pins functions to `bom1`. `DB_POOL_MAX` on Vercel is now 10.
- A separate review of the speed limits found that queries "sent together" inside one transaction still go one after the
  other with `prepare: false` (postgres.js waits for each Describe), and listed the bigger wins left: the session pooler
  with prepared statements (needs a new connection string from Supabase), one simple-protocol statement for BEGIN and the
  role, per-row policy functions, a pinned JWKS, smaller fonts and videos. Not done yet; see the reasons in the chat.
- Shaastra 2027 (IIT Madras, 2 to 6 January) and Cognizance 2027 (IIT Roorkee, 12 to 14 March) added, both read on the
  official sites. Mood Indigo, Techfest, Kshitij and Alcheringa show no exact dates on their sites, so they are not added.

## One number per account, closing keeps the data (18 December 2026)

- A WhatsApp number can be on one account only; the second account gets a plain message instead.
- "Delete account" now closes the account and keeps every record for the owner (privacy page and terms say so).
  The old checks (open report, recent handover) are gone, because nothing is removed any more. The owner can open a
  closed account again or erase it for good from the student's page.
- Added Shaastra 2027 and Cognizance 2027 from their official sites; web search found no confirmed 2027 dates for
  Mood Indigo, Alcheringa, Kshitij, Elan & nVision, Wissenaire, Fluxus, Ignus or Breeze yet.

## Launch prep (18 December 2026)

- **No more test email.** `mailOn()` sends only on Vercel production (or with `SEND_REAL_EMAIL=1`); a mail catcher on
  127.0.0.1 still works for the tests. Before this, local runs and browser tests read `.env.local` and emailed real
  inboxes, including the dummy test addresses.
- **22 more colleges** (`20261218100000_more_colleges.sql`): VIT, MAHE Manipal, MUJ, Amity, MNIT Jaipur, MNNIT Allahabad,
  MANIT Bhopal, NIT Trichy, NIT Warangal, NITK, NIT Calicut, NIT Rourkela, SVNIT, VNIT, NIT Kurukshetra, NIT Durgapur,
  IIIT Hyderabad, IIIT Delhi, IIIT Allahabad, IIIT Bangalore, NSUT, Thapar. Each domain is the institute's own website
  (checked 18 Dec). A domain family may now be a two-part institute domain (`*.manipal.edu`) but never a shared ending
  (`*.ac.in`, `*.edu`, `*.co.in`). Not added: NIT Silchar and DTU (domain not confirmed), `vitstudent.ac.in`.
  The live site needs the new list in `ALLOWED_EMAIL_DOMAINS` (see `.env.example`). They have no logos yet: names show.
- **Test tickets** come down once in the release step (`scripts/launch-cleanup.ts`, TEST_EMAILS and OWNER_EMAILS
  accounts; taken down, not deleted). Control room: "Take down every ticket" for later.
- **WhatsApp openers** rewritten the way students text; **two more emails**: "your ticket is up" and, the morning after,
  "did the handover happen?". **Price check** on each event: face value, lowest here, usual asking price.
- Home: the header is one pill (Safety, Sign in) centred on the wordmark; the hero is one balanced screen, the board no
  longer runs off the edge. Every tape moves at 70 px a second (`tape-track.tsx`).
- Kinds of ticket: two designers argued it (restraint vs energy, both using Anthropic's frontend-design and
  design-critique skills). Result: back to two tapes (the extra two repeated their headings and broke dark mode); the
  burgundy section is cut like a ticket (perforated edges); the carousel became a wallet of tinted ticket spines, one
  open at a time, with its photo, two moves and "then pay" on the stub. Nothing plays on its own.
- 12 more college emblems (from each college's own site, one ink colour); the wall now counts every allowed college.
- **College logos are one colour** (`.college-logo`: grayscale). Two reviewers argued for and against; both found the
  pink on fine crest lines looked like a stain and the dark-mode flip washed it out. Email pictures keep the colours.

## Wallet that plays, rolling numbers, more logos (18 December 2026, evening)

- The kinds-of-ticket wallet plays by itself while on screen (4.2 s each, a bar fills along the stub), holds still
  under a cursor or finger, and shows the handover in small: the ticket crosses first, the ₹ comes back after.
- Rolling numbers (`NumberRoll rollIn`) on ticket prices, the college count, the price check and the dashboard.
- Logos: all 22 new colleges have an emblem (18 cut from their own sites; NIT Trichy, NIT Durgapur, VNIT and NSUT from
  files the owner gave).
- VIT students sign in with `vitstudent.ac.in` (owner confirmed); added beside `vit.ac.in`. SNU's small tiles use its own lettering stacked ("SHIV" over "NADAR", `snu-mark.webp`).
- Sign-in emails: at most one per person in 12 hours (was five a day), to save Gmail's daily limit.
- Owner can change anyone's name and WhatsApp number on the person page (empty removes it). The one-number rule
  still holds. A name the owner sets stays after the person signs in again (`profiles.name_by_owner`).
- NSUT logo fixed: the file is keyed by the short name (`nsut.webp`).
