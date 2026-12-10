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
