# ResTix design direction

Dealt with the installed `taste-skill` (sheets saved in `.taste-skill/`; reprint with
`node ~/.claude/skills/taste-skill/scripts/draw.mjs --show`).

## App screens: `accent-ladder` (seed 1287906864)

Chosen because students use ResTix in quick looks on a phone and the product is full of states
(listing status, resale policy, report priority) that need one hue in pale tints rather than a
money ledger's greyscale.

- **Type:** DM Sans 400/500/600/700 for body and UI; Bricolage Grotesque 800 (`--font-display`) for headings and the wordmark. Title 32 · section 18 · KPI 24 · body 14 · small 12
  (marketing body text stays 16+). Tabular figures on every price, count and table.
- **Colour:** ground `#f9fafb`, surface `#fff`, raised `#f3f4f6`, border `#e5e7eb`, text `#111827`,
  muted `#5f6672`. One hue: raspberry `#b8336a` at full strength only on small marks (the primary
  button, data series, the active nav icon); its tints `#fdf2f7` / `#f8dbe8` / ink `#6b1d3e` carry
  areas (active nav row, badges, progress tracks). No second accent family, no violet/indigo.
- **Shape:** one gap value 24 (16 on phones), no shadows at rest, 1px borders. Radius scale, as
  actually used (written down 10 Dec 2026 instead of refactoring 49 values): controls 6
  (`--radius-control`), panels and app cards 8 (`--radius-card`), chips and pills full, option
  tiles and inner blocks 10–14, tickets 20, marketing surfaces (landing panels, photo bands,
  closing card) 24–36. Pick from this scale; don't invent new values.
- **Buttons:** `primary` (raspberry) is the one main action of a view; `buy` (deep green) is getting
  or confirming a ticket (request, take an offer, share WhatsApp); `dark` is a strong neutral action
  beside them (apply filters, sign in on marketing pages, approve in admin) so the view never has
  two raspberry buttons; `secondary`/`ghost` for the rest.
- **Shell:** open plane. Labelled navigation on the page ground; no top bar on desktop app screens;
  folds to a 48px top bar + full-screen sheet on phones.
- **Screens:** list = count cards that filter; detail = object header + grid; analytics =
  per-period and running-total pairs; settings = two columns (label column + panel).

**Its face:** the product's objects lead. Listings are drawn as a ticket (see "Ticket card" below). Each event gets a stable identity
tint (pale, hues >= 60 degrees apart), like people do in the app rules; identity, not data.

**Signature element:** the ticket card (`<TicketCard>`, `src/components/ticket-card.tsx`): event,
ticket type, kind of ticket and quantity on the ticket; price and status on the stub.

## Landing page: `one-motif` (seed 1223124312), palette and type kept

**The idea:** On this page, *the fest wristband (a coloured Tyvek band with its snap tab)* becomes
*the one motif*: the giant cropped band in the hero, the bullet beside list rows, the button's
notched end, the striped band that splits the page and the footer mark. A rival ticket app has QR
codes; this campus has wristbands, so the competitor test passes.

**The live thing:** the hero's right half is the real exchange: upcoming events with the number of
tickets available right now and the lowest asking price, read from the database. No numbers are
invented; with no listings it says so.

**Imagery:** the product's own interface fragments (`data-ui`), drawn at real size from real data,
and the owner's own photos and clips from a night at their college fest (no stock, no borrowed
pictures). The landing page carries no photo captions.
- Photos: `npm run photos` imports them (wordmark watermark baked bottom-right, EXIF/GPS stripped,
  optional crop with `name@16x9,0.4`). Every crop on the page is anchored `100% 100%` so the mark is never
  cut; shapes that would round that corner off use a pre-cut version instead.
- Where they live: the hero band is cut from a clip (accent wash on top so it stays ours); four
  photos run end to end as one band under the hero; a full-width "don't watch it on someone's
  story" moment (16:9 cut on desktop, portrait on phones); a clip beside the closing line; the
  blue-stage clip on sign-in; the purple stage on the 404 ("this page isn't on the list"); the CO2
  jets on the welcome page.
- Clips (`<LoopVideo>`): muted loops in `public/media/` with clean posters (no watermark, no
  metadata: the clip replaces the poster, so the poster is not stamped). The poster is a real
  priority image (it is the LCP, not the video); the clip loads after the page has, only in view,
  fades in when playing, carries an overlay mark, and never plays with reduced motion or Data Saver.

**Sections (argument order, trimmed 2026-12-04):** hero (what it is, one main button and two
equal ones, the live exchange as small tickets) → tape → how it works (a phone playing the real
flow) → every kind of ticket (tinted showcase) → safe by default (four even tiles) → the one big
photo moment → questions (no topic labels) → one closing card with the live count → footer.
Each promise is said once (tape + safety tiles); there is one crowd photo besides the hero clip.

## Dark mode (added after the first build)

Follows the system setting (`prefers-color-scheme`). True neutral darks (`#0b0b0c` ground,
`#141416` surface, no navy or slate), the raspberry lifted slightly for contrast and still only on
small marks, event tints deepened through CSS `light-dark()`. Every colour is a token in
`globals.css`; components never hard-code hex values. The axe suite scans the main pages in both
schemes (with reduced motion so scroll-entrance content is included).

## The mark (redrawn 2026-10-27, second time)

The earlier ticket stub with a smile and a sparkle is gone. The logo is now the **restix
wordmark** in Bricolage Grotesque 800, lowercase, with a tilted raspberry ticket (notches and a
dotted perforation) as the dot of the i. `src/components/logo.tsx` is the source: `TicketDot` is
the ticket, `TicketI` the letter with that dot, `Wordmark` the whole word. There is no separate
monogram. The favicon (`src/app/icon.svg`) is the lone ticket. The link-preview image uses a
subset of the display font (`src/assets/fonts/bricolage-800-og.ttf`). The photo watermark is the
wordmark itself (see below).

**Photo watermark.** `scripts/watermark.ts` composites `scripts/assets/watermark.png` (the
wordmark rendered once, white with a dark halo) in the bottom-right corner, about 13% of the image
width, clamped to 96-240px. Passing `stamp: false` makes a clean copy with metadata stripped; video
posters use that.

## Ticket card (rebuilt 2026-12-03, owner request)

The seven per-format silhouettes (woven wristband, envelope, wallet pass...) read as corny, and a
horizontal card squeezed everything on phones. Every listing is now one vertical ticket on every
screen, and lists are a grid (one column on phones, two from `md`; the event page drops to one
beside its sidebar at `lg`, two again at `xl`).

- **Shape:** 20px corners, the event's tint, a hairline in its ink; a dotted tear line with a bite
  on each side above a full-width stub (`--stub-h`). No drop shadow at rest.
- **Top:** a calendar block (big day, month, weekday) for the event date; on an event's own page,
  where every listing shares the date, the block shows the kind of ticket instead. Title, then
  ticket type and count, then chips: the kind of ticket (icon + name), a countdown only within a
  week, sample-data tag, "↓ was", multi-ticket deal, "open to offers". A large faint mark of the
  kind of ticket fills the corner. The save heart sits in the top-right corner.
- **Stub:** left, the deal badge (steal / good deal + saving) and the official face value, struck
  through when the price is lower (never the seller's "what I paid"); with neither, how many are
  available. Right, the price in its tier colour and "each" or "asking".
- Everything shown is real data; nothing invents urgency or numbers.

## Price colours

`src/lib/deal.ts` rates an asking price against a yardstick: the ticket type's face value, or when
there is none, the median asking price of live listings of the same ticket type (only with at least
3 of them). The seller-entered "what I paid" is never used, since it could be inflated.

| Tier | Asking price vs yardstick | Colour |
| --- | --- | --- |
| steal | 70% or less | green |
| good | up to 90% | green |
| fair | up to 100% | neutral |
| high | up to 120% | amber |
| steep | over 120% | red |

Steal and good get a sticker on the card and a banner on the listing page. The "Good deals" filter
(`?deals=1`) applies the same rule in SQL. The buy action uses a deep-green `buy` button variant,
separate from the raspberry primary button.

## Motion (CSS only)

Fun, but cheap: no animation library; the only motion script is the small `MotionRoot` observer. Keyframes move `transform` and
`opacity` only, so the compositor runs them (moving the individual `rotate`/`translate`
properties cost about 150 ms of extra paint per load in Lighthouse; switching to `transform` fixed
it). Everything sits behind `prefers-reduced-motion: no-preference`.
- Hero lines slide up on load (transform only, so the headline still paints first).
- Landing sections marked `[data-reveal]` rise in when `MotionRoot`
  (`src/components/motion-root.tsx`, an IntersectionObserver) reveals them. It works in every
  browser, never hides content without JavaScript, and does nothing under reduced motion. (This
  replaced the scroll-driven CSS animations, which only some browsers support.)
- The tape strip runs as a ticker; the logo's ticket dot drops in on load.
- The "free. no cap." sticker wobbles twice on arrival and on hover (not forever).
- App screens: prices roll like odometers (`NumberRoll`), chosen chips and options press back,
  ticket lists and page titles rise in, the sell preview flips when its shape changes.
- Footer letters hop on hover and the big ticket
  sticker floats; agreed prices get a one-shot confetti pop; photos zoom slightly on hover.

## Pickers and quick picks (added 2026-12-03)

Tap before type. Every date, time and price field offers one-tap chips first; date-times also get
an iOS-style wheel (`components/ui/wheel.tsx`) under the real input once a value is set. Chips are
pills (`aria-pressed`, accent tint when on); the wheel's chosen row sits in a `raised` band, other
rows fade and tilt (set per row by the component, flat under reduced motion). No mask gradients:
the fade is per-row opacity. The sell form's price meter uses the price tokens, with the band the
price falls in at full strength and the rest at 30%.

## Footer

"see you at the next one.", the links, then the name set enormous and cropped by the page edge,
with the ticket stuck on beside it (`components/site-footer.tsx`).

## Voice: Gen Z, but trustworthy (owner request, 2026-10-27)

No student-facing text names a college or an email domain; the copy works for any campus.

Write like a friend in your batch who actually reads the rules.
- **Casual and short in product moments:** "got a spare wristband?", "someone's looking for this",
  "no tickets here yet. be the first.", "sorted", "lowkey the safest way to resell".
- **Lowercase is fine for tiny moments** (empty states, toasts, button sublines); headings and
  buttons stay sentence case so they scan.
- **Never slang where it matters:** errors, safety guidance, policy, privacy, moderation and anything
  about money or handover are plain and exact. No jokes about scams.
- No emoji in the UI (house rule), no "fam/bestie" overload, no fake hype or fake numbers.
- Second person, active verbs, Indian campus context (fests, wristbands, hostel gates, UPI happens
  between you two, not on ResTix).

## House rules kept everywhere
No eyebrows, no monospace outside code, no 01/02/03, no gradients, no shadows at rest, no glass, no
emoji, no icon-topped feature cards, headlines two lines or fewer, sentence case, one h1 per page.

## Added on top of the landing (16 Dec 2026)

A full redesign (straight strips, neutral tickets, static hero) was tried on 15 Dec and **rejected by the
owner**. Build on this design; don't replace it.

- **The tape** runs alone under the hero, leaning up like a slash and overlapping the black section. The X of
  two crossed tapes was tried and dropped: the crossing hid the logos and read as clutter.
- **College wall** (`components/college-wall.tsx`) after "how it works": the line on the left, three columns of
  logo cards drifting past each other on the right.
- **College logos** (`public/colleges`, `lib/college-logos.ts`): the official files, shapes untouched, main
  colour ink and second colours raspberry. Never drawn by hand, never next to "official" or "partner".
  SNU's logo is lettering. The sign-in page lists the colleges with the same logos.
- **The big tick** (`components/moment.tsx`): after a request, a yes, a handover or a listing going live. It
  follows the server's answer, closes itself, and says the one safety thing that matters next. The landing's
  phone ends on the same tick.
- **Sound** (`lib/sound.ts`): a soft tap and a two-note "done", only after the person's own tap, off with
  one tap and remembered on the device.
- The wristband icon is a wristband (it was the awareness ribbon).
- **Account** is the student's own pass (the sign-in ticket) over a photo, four counts that open the right tab,
  the number, this device, and quiet folds for the rare things.
- **Dates** are picked on the drum everywhere a student sees them (`DateTimeQuick`, `DayFilter`). The browser's
  own box only shows when a keyboard focuses it. Analytics for moderators still uses it.
- **Reading pages** open inside the app with its menu when signed in, with a Back link.
- **Motion rules added:** prices never roll in from zero (a half-rolled price is a wrong price); page entrances
  play once per page, not on every return; the tick fades out; no confetti behind a full-screen tick.
- Sold, expired and removed tickets lose their tint. Requests for an event more than a day past count as done.

## Sign-in, second tape, admin (16 Dec 2026)

- **Sign-in** is one scene: the night behind, "get in. it's one tap." and three promises on it, the pass on the
  right with one large Google button. Below it, college search and "request your college".
- **Two tapes:** ink with the house rules leaning up and running left; raspberry with the reasons people come,
  leaning down and running right, between "how it works" and the colleges.
- **Hero:** one large button and "How it works". "Add an event" lives on the Events page.
- **Dashboard:** what needs a decision is the one loud panel; everything else stays quiet.
- **Tapped tickets grow into their page** (React `<ViewTransition>`, name `ticket-<id>`); `listings/[id]/loading.tsx`
  carries the same name so the move starts at once. Browsers without support, and reduced motion, just navigate.
- **Switches** (`ui/switch.tsx`) are for things that are on or off; green means on.

## Dark mode first (16 Dec 2026, owner's hard rule)

Found by shooting every page in dark and measuring how much of it is near white, then fixed:

| What was wrong | Why | Now |
|---|---|---|
| The rules tape turned white | it used the button colours, which flip | its own token `--color-tape`: ink in light, lifted charcoal in dark (later set to white again, see the last section) |
| College cards and badges were white slabs | fixed white, for dark-ink logos | dark cards; `.college-logo` flips the ink and keeps raspberry |
| The landing's phone was white, with one dark chip on it | fixed light colours beside one that followed the scheme | every colour in it follows the scheme |
| The crash page was always white | fixed colours | `light-dark()` |
| Autofilled fields could go pale blue | Chrome's own style | painted in our surface colour |

- Corners are softer everywhere: cards 16px, controls 10px.
- **Event photos:** an event without a cover shows one of three CC0 photos for its kind (`lib/event-photos.ts`,
  credits beside the files). It never claims to be the event; a moderator's cover replaces it. The giant
  category word is gone.
- **Inquiries** are grouped "your move", "waiting on them", "done". Each card is the ticket (photo, event, price
  stub), then the person, three progress stops, and the message as a chat bubble.
- **Moderation:** the four queues sit on top of each queue page with their counts; common reasons are one tap.
- "Staying safe" moved from the menu to the small links under the name.

## Event builder, codes, fuller ticket pages (16 Dec 2026)

- **The first tape is white in dark mode too.** The owner tried it dark and asked for white back. It is the one
  allowed exception to "no white slabs" (`--color-tape`).
- **Forms ask one thing at a time** when a student fills them (event request). Enter goes to the next question and
  never sends. A missing answer is said next to its field, with one shake and a low sound. A live poster fills in.
- **Who can buy** is one picker everywhere: own college, every college, or a searchable list with Select all and
  "Everyone except ...".
- **Photos:** three stock photos per kind of event, or your own file. The preview is the photo that gets saved.
- **Codes:** round dots with raspberry eyes on white; tested with Chrome's barcode reader. "My code" is live.
- **Ticket cards** carry the event's photo when they stand outside their event page. A listing page shows where the
  price sits, how the handover goes and the details, so it is never an empty column.

## Motion details (16 Dec 2026)

Asked for by the owner. Styles are in `src/app/motion.css`. Nothing here moves with reduced motion on.

| Detail | Part | Where |
|---|---|---|
| Ticket piles | `stack-grid.tsx`, `ticket-stack.tsx` | /tickets: one tile per event, grows open on tap |
| Toggle squash | `ui/switch.tsx`, `.switch` | email alerts, share WhatsApp |
| Hold to confirm | `ui/hold-button.tsx` | sold, take down, delete, handover result, suspend, reject, remove |
| Tab pill glide | `ui/glide.tsx` | sidebar, phone menu, inquiries, students, reports |
| Skeleton handoff | `handoff.tsx` | pages that load behind a skeleton |
| Button to progress bar | `ui/submit-button.tsx`, size `lg` | publish, request, say yes, send for approval |
| Origin-aware menu | `ui/menu.tsx`, `ui/sheet.tsx`, phone menu | sort, share, my code, menu |
| Search expand | `ui/search-expand.tsx` | tickets, events, students |
| Velocity tilt | `velocity-tilt.tsx` + `data-tilt` | tickets, piles, posters |
| Liquid heart | `save-button.tsx` | saving a ticket |

Rules: a hold is only for things that can't be undone, and a screen reader can confirm with two activations instead.
The progress bar slows down and never reaches the end by itself, because nobody knows how long the server takes.

## Calmer motion, the pile, the inbox (16 Dec 2026)

The owner liked the ideas of the motion pass but found the result tacky. What changed, and the rules from it:

- **No bounce.** Anything that travels uses one curve, `--ease-glide` in `motion.css`: quick to leave, soft to arrive,
  never past the mark. No crooked cards, no items crossing each other, no two texts on top of each other in a fade.
- **The magnetic button is gone** ("looks weird"). Don't bring it back.
- **Ticket pile:** a neat pile with two slivers below. A tap lifts the tile off a still, dimmed page and it grows into
  its tickets; closing runs back into the tile. A search that finds one event just lays its tickets out.
- **Inquiries is an inbox:** every deal in one list (your move, waiting on them, done), the open one beside it as a
  conversation, offers as price tags, and one big button for the likeliest next step that is always in view. On a phone
  the conversation slides over the list and Back closes it. Answering a deal never swaps it for another.

## Lift, posters, steps, stall (16 Dec 2026, late)

- **The lift** (`components/lift.tsx`) is the one way a tile opens: ticket piles and event posters. It moves with
  transforms only, so it stays smooth while the page is busy. Inside a lift: no masks, filters or backdrop blurs, the
  content mounts after the move has started, and the large photo loads after it lands.
- **College logos** stand in for the college's name on tickets, posters and headers (`components/college-mark.tsx`).
  The name stays for screen readers. A logo says which campus, nothing more.
- **Events** is a wall of posters: the soonest large, the rest by month, search and kinds answer as you type.
- **Long forms are steps** (`components/step-bar.tsx`): selling and the admin's event editor ask one thing at a time.
  Enter goes on, reached steps can be tapped, and going live is a hold. Hidden steps stay mounted: never key a step.
- **My listings** has its controls on the ticket: price, on/off, sold. The totals are real sums.
- **My stall** replaced the pass code. Nobody needs to scan a person they are standing next to; one code for everything
  you sell is worth sharing. It shows a name only together with tickets the viewer can already see.

## Emails and the profile picture (16 Dec 2026, night)

- Every email is a ticket: the event's photo, the college's logo, one line in Bricolage, the facts and the price on a
  raspberry stub. It is **drawn as a picture** (`src/mail/art.tsx`) because Gmail recolours emails in dark mode and no
  mail app has our fonts. Under it: one or two plain lines and one button (`template.ts`). Words live in `mails.ts`.
- Nothing important is only in the picture: the same words are in its alt text and in the plain-text part.
- See them without sending: `npm run mail:test -- preview some/folder`. Send one of each: `npm run mail:test -- <address>`.
- `brand/restix-google-profile.png` is the account picture: the logo's ticket in white on raspberry, inside the circle
  Google cuts. The wordmark can't be read at inbox size, so it isn't used there.
- The sign-in email (`signInMail`) goes out after each Google sign-in, to everyone: it is a safety notice, so it has no off
  link and says why it came. At most one a minute and five a day per person.

## Short attention on a phone (17 Dec 2026)

- **Thumb bar** (`TabBar` in `shell/nav.tsx`): Tickets, Events, Sell, Inquiries, Account. It steps aside on `/sell` and on
  a ticket, which have their own button at the bottom. Titles drop the buttons it already has (`wideActions`).
- **The thing people came for is on the first screen.** Find tickets has one row of chips, then one line with the count,
  "Filters" and the order. With nothing listed, search and filters are hidden and the coming fests show instead, each
  with "I want a ticket".
- **Joining is one screen**: one optional field, one tick, one button.

## Tapes and logos (18 Dec 2026)

- Two tapes on the landing: rules (ink, up) and moods (raspberry, down), both at 70 px/s. More read as repetition.
  Other seams use the product's own shape: the kinds section has perforated ticket edges (`.perforated`).
- College logos are drawn in one colour on the site. Raspberry is for actions, not for other people's crests.
