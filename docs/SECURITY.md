# Security

ResTix holds student identities, private contact details and moderation records, and its
listings involve real money changing hands off-platform. Security is a release blocker.

## Threat model

| Actor | Wants to | Main defences |
| --- | --- | --- |
| Outsider (no campus account) | Get in, scrape students, post listings | Google sign-in + exact domain allowlist on every request; private schema; RLS; no public student data |
| Student with a valid account | Scam buyers, impersonate, spam, inflate prices, harass, evade moderation | Event policy enforcement (app + DB), face-value caps, contact details blocked from public text, rate limits, reports, restrictions, audit log, deletion blocked while reported |
| Buyer | Tamper with inquiries, read others' conversations, forge outcomes | Parties-only RLS, immutable inquiry content, pending-only inserts, one confirmation per party |
| Moderator | Overreach, act on own case, act on another college, erase history | College-scoped policies, no self-moderation, append-only audit log, reasons required, appeals |
| Anyone with the public Supabase key | Use PostgREST to read/write tables | `restix` schema not exposed; RLS + column grants anyway |
| Network/browser attacker | Open redirect, XSS, CSRF, clickjacking, session theft | `safeNext`, React escaping, no raw HTML, Next server-action origin check, CSP, frame-ancestors none, httpOnly cookies |

## Controls in place

**Authentication**
- Google OAuth via Supabase Auth, PKCE, code exchanged server-side (`auth/callback`). Only
  identities whose provider is `google` are accepted.
- Server-side session check uses `supabase.auth.getClaims()` (verifies the JWT signature),
  never `getSession()`.
- Email must be verified (Supabase confirmation AND Google's `email_verified`).
- `ALLOWED_EMAIL_DOMAINS` is the single allowlist (`src/lib/email-domain.ts`), re-checked on every
  request from the session's email. An entry is an exact domain (`snu.edu.in`) or a domain family
  (`*.iitm.ac.in`: the domain and its subdomains, which only the institute can create). Never
  substring matching; a family needs 3+ labels (no `*.ac.in`); `alumni*` subdomains never match.
  The `hd` hint is sent only for one exact domain and is not trusted.
- Supabase session cookies are set httpOnly, SameSite=Lax, Secure in production.
- Dev sign-in: HMAC-signed cookie, constant-time compare, 7-day expiry; refused unless
  `AUTH_MODE=dev`, not on Vercel, and not a production build (except an explicit local test flag).

**Authorization (two layers)**
- App: every page calls a `require*` guard; every server action re-reads the viewer and checks
  `writeBlockReason()` or the role. User ids always come from the session.
- Database: private schema, RLS on every table, column-level grants, SECURITY DEFINER helpers
  with fixed `search_path`, guard triggers for immutable fields and status transitions, event
  policy and face-value enforcement, college-scoped moderator powers. See docs/DATABASE.md.
- `asSystem` (RLS bypass) is limited to: profile creation at sign-in, the viewer lookup,
  analytics, rate limits, maintenance, the landing page's aggregate counts, onboarding and
  deleting one's own account.

**Input and output**
- zod validation on every action; control characters stripped; lengths bounded in DB checks.
- Parameterised SQL only (postgres tagged templates); LIKE patterns escaped.
- No `dangerouslySetInnerHTML`. The only user-supplied link is a strict `https://wa.me/<digits>`
  match; everything else renders as text.
- Public listing text cannot contain phone numbers, emails or social links.
- Redirects from user input go through `safeNext` (same-site paths only, re-checked after
  normalisation).

**Abuse**
- Postgres-backed rate limits on listing creation/edits, inquiries (burst + daily), responses,
  reports, appeals, profile edits, saves, moderation actions, dev sign-in and analytics beacons
  (per account, and per IP for anonymous traffic).
- One open inquiry per buyer per listing; one open report per reporter per target; one open
  appeal per person.

**Headers**
Per-request nonce CSP from the proxy (`script-src 'self' 'nonce-…' 'strict-dynamic'`, no objects,
no framing, restricted form targets), X-Frame-Options
DENY, nosniff, Referrer-Policy, Permissions-Policy, COOP, HSTS when served over HTTPS,
`X-Powered-By` removed.

**Privacy**
Emails and WhatsApp numbers live in `profile_private` (owner + moderators of that college).
Status reasons are owner/moderator only. Analytics hold no IPs, search text or names. Logs
record error messages, not personal data. A seller's number reaches one buyer only, copied onto
that inquiry when they accept with "share my WhatsApp" (`inquiries.seller_whatsapp`, readable by
the two parties). The buyer's number goes the other way at the same moment and no earlier: the
`inquiries_whatsapp_handoff` trigger (security definer) copies it from the buyer's own
`profile_private` into `inquiries.buyer_whatsapp` only when the inquiry becomes `accepted` and the
buyer ticked "let them WhatsApp me" when asking. It blanks the column on insert and keeps it fixed
on every other update, and clients have no grant to write it, so neither side can plant or change
it. Before acceptance nobody sees anyone's number. Chat links are built at render time and only
for well-formed E.164 numbers; the prefilled messages end with a "Sent via ResTix" line. Owner photos go through `npm run photos`, which drops EXIF (GPS, device, time).

**Event covers**
Only moderators upload them. The browser shrinks the image first; the server then refuses
anything over 1.4 MB, any type but JPEG, PNG, WebP or AVIF (no SVG), anything sharp can't decode
(`failOn: "error"`), images over 40 megapixels (decompression bombs) or under 200px, and
re-encodes what's left as WebP, which drops all metadata. The image is checked before the event
is saved. Covers are served only to signed-in students who can see the event (RLS on
`event_covers`), as `image/webp` with `nosniff`, at a versioned URL. Server Actions accept bodies
up to 1.5 MB for this.

**Bargaining**
Offers carry no payment and move no money. The database decides what's allowed (see
DATABASE.md, `prepare_offer` / `guard_offer_update`): parties only, in their own name, never above
the asking price or face value, one open offer, only the other side accepts, and the agreed price
can't be written directly. Offers are rate limited (40/hour per account).

**Saved listings and price signals**
The watchlist (`saved_listings`) is private: RLS lets you read and delete only your own rows and
insert only for yourself, while you can browse, for an active listing you can see that isn't yours.
Sellers cannot learn who saved their listing. The server caps saves at 100 per user and rate
limits them (`save`, 120/hour). The "good deal" tiers and filter never use the seller-entered "what
I paid" price, because the seller could inflate it; the yardstick is the ticket type's face value
or the median asking price of live listings of the same type (see docs/DESIGN.md).

## Security review (27 Oct 2026)

An independent read-only review (separate agent) found the issues below. All are fixed and have
regression tests (`tests/integration/hardening.test.ts`, `review-fixes.test.ts`,
`src/lib/safe-redirect.test.ts`, `tests/e2e/access.spec.ts`).

| Severity | Finding | Fix |
| --- | --- | --- |
| High | Open redirect: `/sign-in?next=/.//evil.com` normalised to `//evil.com` | `safeNext` re-checks the normalised path |
| Medium | Face-value cap trusted the seller's stated original price | Cap also uses the ticket type's published face value (app + trigger) |
| Medium | Appeals never linked to the decision (log unreadable by users); duplicate open appeals possible | `my_latest_moderation_action()` definer function; unique open appeal per user |
| Medium | Rejected listing could be republished straight to live | Republishing goes to review (app); trigger blocks rejected/closed -> active |
| Medium | DB rules weaker than app rules (policy bypass on direct insert, pre-accepted inquiries, forged report snapshots, pre-decided appeals, deleting contacted listings, event deletion) | Hardening migration: rule-checking triggers, stricter insert policies, server-built snapshots, delete limits, no event deletes |
| Medium | Moderators not scoped to a college | `moderates(college)` in every moderator policy |
| Low | Moderator approval could apply to a version they hadn't seen | Version check on approve/reject/hide/remove |
| Low | Analytics beacon flooding (no Origin, rotating anon ids, free-text props) | Same-origin required, per-IP limit, props allowlist |
| Low | Account deletion could escape open reports | Blocked while reports are open |
| Low | Any Supabase provider accepted | Google only, checked in callback and on every request |
| Low | Supabase cookies not httpOnly; no CSP | httpOnly cookies; nonce-based CSP with no inline scripts |
| Low | Restricted sellers couldn't close listings; their listings stayed contactable | Restricted sellers may pause/close; restriction pauses live listings |
| Low | Reports about other colleges' users | Same-college check in the report trigger |
| Info | Unbounded analytics date range | Capped at 366 days |
| Info | `.env.example` ignored by git | Re-included |

## Remaining risks (accepted or out of scope)

- **Inline styles are allowed** (`style-src 'unsafe-inline'`) because per-event tints are set
  with style attributes, which nonces can't cover. Scripts are strict: per-request nonce plus
  `'strict-dynamic'`, no `'unsafe-inline'` (set in `src/proxy.ts`, verified by an E2E test that
  fails on any CSP violation).
- **Off-platform fraud.** ResTix cannot verify tickets, prevent payment scams, or recover money.
  The UI says so repeatedly; moderation is after the fact.
- **Institutional account compromise.** A stolen campus Google account is a valid account until
  its session expires. Configure a Supabase session time-box where available.
- **Leaving the institution.** Access ends when the Google account is disabled and the session
  expires; there is no enrolment check (none was provided).
- **Analytics counts are approximate** and self-reported outcomes can be gamed by colluding users.
- **Multi-college analytics are deployment-wide** (anyone with the `admin` role sees all
  colleges' aggregate analytics: counts only, no personal data). With 27 colleges live, keep the
  `admin` role for the ResTix owner and give college helpers `moderator` (no analytics access),
  or add college scoping to `analytics_events` first.
- **Events open to other colleges** (`events.audience`): students of the invited colleges see
  the event, its listings and sellers' names and track records, and can sell for it. Moderation
  stays with the host college. A seller can limit a listing to chosen colleges
  (`listing_buyer_colleges`, private to the seller and moderators).
- **Free hosting tiers** have no automatic backups (Supabase Free) and may pause; see DEPLOYMENT.md.
- **Real Google sign-in has not been exercised end to end** in this build (no credentials).

## Reporting a vulnerability

Contact the ResTix maintainers privately (see the sign-in page of the deployment). Please don't
open public issues for security problems.

**Temporary testers (`TEST_EMAILS`)**
An optional list of exact addresses let in alongside the college domains, for testing with
people outside the college. Exact, lower-cased whole-address match only (no wildcards, no
domains); they join `DEFAULT_COLLEGE_SLUG`'s college. While any are set, Google's `hd` hint is
not sent, so their personal accounts appear in the picker. Remove the variable before a real launch.

## Email alerts and public college requests (16 Dec 2026)

- **New uses of `asSystem`:** `server/alerts.ts` (the person causing an alert must not be able to read the other
  person's address, so the server looks it up and never returns it) and the insert in `server/college-requests.ts`
  (the visitor has no account, so there is no user for RLS).
- Alerts carry first names, the event and prices. Never a phone number, an email address or message text.
  Tested in `tests/integration/alerts-trust.test.ts` with a local mail server.
- College requests: 3 a day per address (kept only as a salted hash in the limit key), 150 a day in total, a
  honeypot field, strict shapes. The command shown to the admin strips characters that mean something to a shell.
- Server errors reach the admin's inbox at most once an hour per page, with the route pattern and not the address.
- Next.js moved from 16.4.3 to 16.5.2 for seven moderate advisories (GHSA-mfr8-8qww-v76h, vc7v-qv4w-wrv8,
  7qx7-33qx-rqx2, f3mh-rxg3-f5g2, pc58-hwjq-p385, rhh4-g77r-r9qj, vvgp-ww4w-46vf). `npm audit` reports none after it.

## Stall codes and platform admins (16 Dec 2026)

- **Stall codes** (`/s/<seller id>`) are plain links. They need a college sign-in, and row-level security decides which
  listings show. The seller's name appears only together with a listing the viewer can already see, so a code cannot be
  used to look anyone up. No `asSystem`.
- A share code is the public page link only. It never contains the ticket's own entry code.
- **Platform admins** see and manage every college. The app cannot grant this; it takes database access (or being listed
  in `OWNER_EMAILS` / the permanent owner `restix.co@gmail.com`).
- A student's picture on an event request is re-encoded by the server and private until a moderator approves it.

## Launch & offers hardening (20 Dec 2026, migrations `20261220090000` & `20261220100000`)

- **Closed accounts & peer-admin isolation (`20261220090000`)**: `is_eligible()`, `can_browse()`, `is_platform()`,
  `moderates()`, and `administers()` enforce `closed_at is null`. `college_requests` and `analytics_events` are
  restricted to `is_platform()`. `guard_peer_admin_role()` blocks college admins from touching peer `admin` roles,
  `guard_closed_profile()` stops closed-account status changes outside `asSystem` (`reopenAccount`), `profile_status_reason()`
  is scoped to self or `moderates(college_id)`, and `guard_one_number()` uses `pg_advisory_xact_lock` so closed-account
  WhatsApp numbers stay locked without TOCTOU races.
- **Offers RLS & action parity (`20261220100000`)**: `answerOffer()` (`canWindDown`) and Postgres `offers_update` RLS +
  `guard_offer_update()` block `suspended`, `closed`, `unverified`, `domain_not_allowed`, and `no_profile` accounts from
  withdrawing, declining, or accepting offers, while allowing `restricted` users to wind down (`withdraw`/`decline`) and
  requiring `is_eligible()` to `accept`.
- **Owner transcript review (`/admin/deals`)**: platform-owner only (`dealProof()`), audit-logged into
  `restix.moderation_actions` (`action = 'read_deal'`, deduplicated per 10 minutes per deal).
- **Owner sign-in & release fallback**: `restix.co@gmail.com` is always included in `ownerEmails` and `scripts/release.ts`,
  and `completeSignIn()` falls back to the earliest configured college if `DEFAULT_COLLEGE_SLUG` is unset so the platform
  owner cannot be locked out.
- **Alert caps & cron safety**: `alertSignIn()` is capped at 1 per 7 days (`SIGN_INS_EACH = 1`), `morningRun()` delivers
  the admin digest first with a 38s budget (`maxDuration = 60`), and `alertWanted()`/`morningRun()` pre-filter against
  `alert_log` and `email_alerts` so opted-out/already-alerted rows cannot starve remaining students.
