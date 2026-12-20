# Database

Postgres. Source of truth: `supabase/migrations/*.sql`, applied in filename order by
`scripts/migrate.ts` (tracked in `restix_meta.migrations`). Everything lives in schema `restix`.

## Tables

| Table | Purpose | Notes |
| --- | --- | --- |
| `colleges` | One row per institution | SNU, 23 IITs, 3 BITS campuses, NITs, IIITs, IIMs, and universities (migrations 20261214090000, 20261218100000, 20261220110000) |
| `college_email_domains` | Domain -> college; `include_subdomains` makes it a family | A domain must ALSO be in `ALLOWED_EMAIL_DOMAINS` to sign in; the longest match picks the college |
| `profiles` | Public profile: display name, college, `email_verified_at`, status | PK = `auth.users.id` (cascade delete) |
| `profile_private` | Email, optional WhatsApp | Owner and moderators only |
| `admin_roles` | `moderator` / `admin` | Written by admins or `scripts/grant-role.ts` |
| `events` | Event, schedule, status, **transfer policy** + source | `is_fixture` marks sample data. `transfer_policy` defaults to `allowed`; the policy source is optional |
| `ticket_types` | Per-event ticket types with face value | |
| `ticket_listings` | The listing: format, quantity, prices (paise), optional multi-ticket deal (`bulk_min_quantity`, `bulk_price_paise`), handover, status, expiry, `version` | |
| `saved_listings` | A student's private watchlist: `user_id`, `listing_id`, `created_at`; PK is both ids | Sellers never learn who saved their listing |
| `event_covers` | One cover image per event: a WebP (max 1.5 MB, made by sharp, metadata stripped), its size, a tiny blurred data-URL placeholder and a version that busts caches | Read: same college. Write: moderators of the event's college. Served by `src/app/event-cover/[id]/route.ts` |
| `event_wants` | "I want a ticket": one row per student per event | Own rows only (read/insert/delete); insert only for events you can see. Counts come from `event_want_counts(uuid[])` (security definer, college-scoped), never names |
| `inquiries` | Buyer -> seller request; on accept the seller shares `seller_whatsapp` (E.164) and/or a `seller_contact_shared` note, and the database copies the buyer's number into `buyer_whatsapp` if `buyer_shares_whatsapp` (chosen when asking); `agreed_price_paise` once an offer is accepted | `seller_id` denormalised for RLS; `buyer_whatsapp` has no column grant and is set only by the `inquiries_whatsapp_handoff` trigger |
| `offers` | Bargaining on an inquiry: who offered how much, and what happened (`open/accepted/declined/superseded/withdrawn`) | one open offer per inquiry; parties (and that college's moderators) read |
| `transaction_confirmations` | Each party's private outcome | one per party per inquiry |
| `reports` | Reports with a snapshot of the listing at report time | priority set by trigger |
| `moderation_actions` | Append-only audit log | no update/delete grants |
| `appeals` | Appeals against moderation | |
| `analytics_events` | First-party events | purged after 18 months |
| `rate_limits` | Fixed-window counters | no client access |
| `event_suggestions` | Students request a missing event (name, `starts_at`, `venue`, `category`, details); moderators approve, edit first, or decline | college set by trigger; private until a moderator approves; a student's request never creates an event itself, approval does (`approveSuggestion` in `src/server/event-admin.ts`) |

## Constraints worth knowing

- Prices: integer paise, 0 to 10,000,000 (Rs 1,00,000). Quantity 1-10.
- Listing statuses: `draft, pending_review, active, paused, sold, unavailable, expired, removed, rejected`.
- `inquiries_one_open`: unique (listing, buyer) while pending/accepted.
- `reports_one_open_listing` / `_user`: one open report per reporter per target.
- `appeals_one_open`: one open appeal per user per moderation action.
- Events: `ends_at > starts_at`; unique `(college_id, slug)`.
- `ticket_listings_format_check`: format is one of `wristband, paper, qr, email, app, pass, token,
  other`. The old value `digital` was migrated to `qr`; the app still accepts `digital` from old
  links and forms and treats it as `qr` (`parseFormat`).
- `ticket_listings_handover_fits_format`: physical formats (`wristband, paper, pass, token`) must
  be `in_person`; `app` must be `digital_transfer`; other formats may use either. Added `NOT VALID`,
  so it applies to every new or changed row and older rows are not checked. The quick listing form
  leaves handover out and the server picks `defaultHandover(format)`.
- `ticket_listings_bulk_check`: `bulk_min_quantity` and `bulk_price_paise` are both set or both
  null. When set: threshold 2-10 and not above `quantity`; price 0 to 10,000,000 and below
  `asking_price_paise`. Written with explicit `is not null` tests because a CHECK that evaluates
  to NULL passes.
- `saved_listings`: the server caps a user at 100 saves (`MAX_SAVED`, not a DB constraint).

## Which events students see

`transfer_policy` still has four values (`allowed, face_value_only, not_allowed, unknown`), but the
app only shows students events that are `allowed` or `face_value_only` (the `resaleOk` filter in
`src/server/events.ts`: event lists, the sell form and the landing page counts). Restrictions are
optional and set by moderators; the database triggers keep enforcing whichever policy an event has.

## Moderator scope

Since the hardening migration, every moderator power is checked with `moderates(college_id)`:
a moderator or admin acts only within their own college (listings via their event, profiles,
events, ticket types, inquiries, reports, the audit log, appeals, roles).

## Row-level security

All tables have RLS enabled. Policies use helper functions (SECURITY DEFINER, fixed
`search_path`): `is_moderator()`, `is_admin()`, `is_eligible()` (verified + active),
`can_browse()` (verified + not suspended), `my_college_id()`, `profile_status_reason(uuid)`.

| Table | Read | Write |
| --- | --- | --- |
| profiles | any signed-in user, **public columns only** (column grants) | self: `display_name`; moderators: `status`, `status_reason` (trigger blocks self-status changes) |
| profile_private | owner, moderators | owner: `whatsapp_number` |
| events / ticket_types | same college / any | insert/update: moderators; delete events: admins of that college only (cascades to ticket types, listings, requests, offers, saves, wants, cover) |
| ticket_listings | owner always; moderators; browsers of the same college for public statuses | insert: eligible owner; update: owner (columns granted) or moderator; delete: owner |
| inquiries | buyer, seller, moderators | insert: eligible buyer on an active listing, matching seller; update: parties, moderators (trigger limits who sets what) |
| transaction_confirmations | parties, moderators | the party, once, after acceptance |
| reports | reporter, moderators | insert: eligible reporter, `open` only; update: moderators |
| moderation_actions | moderators | insert: moderator as themselves; never update/delete |
| appeals | owner, moderators | insert: owner; update: moderators |
| analytics_events | admins | server only |
| rate_limits | none | server only (via `hit_rate_limit`) |
| event_suggestions | suggester, moderators of that college | insert: eligible student as themselves, `open` only; update: moderators of that college |
| saved_listings | the user's own rows only | insert: yourself, only while `can_browse()`, and only for an `active` listing you can see that isn't yours; delete: your own rows; no update |

## Guard triggers

- `guard_listing_update`: seller, event and creation time are immutable; `version` must increase
  by exactly one; non-moderators can't set `removed`/`rejected`, restore a removed listing,
  publish from review, or touch review fields.
- `guard_listing_update` also treats `bulk_min_quantity` and `bulk_price_paise` as listing details:
  a restricted seller can't change them (they can still pause or close). Sellers can edit both
  columns (column grant).
- `guard_listing_insert`: new listings start as draft/pending/active only.
- `guard_inquiry_update`: content immutable; buyers may only withdraw; sellers may only
  accept/decline/close; withdrawn/declined can't reopen; only the seller sets `seller_whatsapp`;
  `agreed_price_paise` only changes through an accepted offer (never written directly, no grant).
- `prepare_offer` (before insert on `offers`): the maker is a party and offers in their own
  name; the conversation is open, the listing active and no price agreed yet; the amount is at
  most the asking price and, on face-value events, at most the face value; a buyer can only open
  bargaining on a listing marked "open to offers" (a seller can always offer); the previous open
  offer becomes `superseded`.
- `guard_offer_update`: amounts and makers are immutable; only the other party accepts or
  declines; only the maker withdraws; answered offers stay answered. `apply_accepted_offer`
  copies an accepted amount onto the inquiry.
- `guard_profile_update`: only moderators change status; nobody changes their own status.
- `set_report_priority`: priority comes from the reason.

## Functions

- `hit_rate_limit(bucket, limit, window_seconds)`: atomic counter, returns whether allowed.
- `expire_listings()`: marks overdue open listings expired.
- `purge_old_data()`: analytics > 18 months, stale rate-limit rows, then `expire_listings()`.

## Running migrations

```bash
npm run db            # local PGlite: applies migrations, seeds fixtures on first run
DATABASE_URL=... npm run db:migrate   # any Postgres, including Supabase (use the DIRECT or session connection)
```

Never run `db/local/supabase_shim.sql` against Supabase; it recreates Supabase's own objects for
local use only.

## Tests

`tests/integration/rls.test.ts` attacks these rules directly as authenticated users (forged
seller ids, self-verification, moderator-only statuses, reading private emails, rewriting the
audit log, version skipping, cross-college reads, and more).

## Signals (migration 20261027100000)

- `event_want_counts(p_events uuid[])`: how many students want each event, for the viewer's college.
- `seller_stats(p_seller uuid)`: handovers both sides confirmed as `completed`, the number of
  answered requests in the last 120 days and their median reply time in minutes. Empty for
  sellers outside the viewer's college. Aggregates only.
- `ticket_listings.previous_price_paise` / `price_dropped_at`: set only by the
  `listings_price_drop` trigger when the asking price goes down (keeping the highest price of
  the past week through a series of cuts), cleared when it goes up, never set on insert. No
  column grant, so clients can't fake a drop. Cards show it for 7 days. `price_set_at` records
  when the price last changed (same trigger, same no-grant rule). The old price only counts as the
  "was" price once it had been the asking price for a day, so raising a price and dropping it back
  an hour later shows no markdown.

## Admin powers (migration 20261028120000)

- `events_delete`: an active admin of the event's college (`administers(college_id)`) may delete
  it; moderators, students and admins elsewhere can't.
  Foreign keys cascade to everything listed under it; reports, appeals and audit entries keep
  their rows with the link set to null. `deleteEvent` in `src/server/admin.ts` writes the audit
  entry first (with the event's name in `metadata`) and requires the name typed back.
- `moderation_actions.action` also allows `delete_event` and `export_users`. Each spreadsheet
  export (`/api/admin/export`, admins only) is logged with its row count.
- One admin: the app only grants and removes the `moderator` role (`/admin/team`); `admin` is
  granted with `scripts/grant-role.ts`.
- Test events (`createTestEvents` / `removeTestEvents` in `src/server/admin.ts`, admins only): six
  random sample events per click, flagged `is_fixture` with slugs starting `test-`, capped at 30.
  Removal only touches those slugs, so the dev seed's sample events are never deleted.
- Accounts directory and export are scoped to the admin's own college (`my_college_id()`).
- `deleteAccount` refuses when the person is their college's only admin, or has an accepted handover in
  the last 60 days or a moderator-removed listing in the last 90 (so the other side can still report).

## Security hardening (migration 20261029090000)

From the 2026-10-29 review, each backed by `tests/integration/security.test.ts`:

- A seller can't move a `rejected` listing anywhere but `pending_review` (`guard_listing_rejected`).
- `listings_delete_owner` checks open reports through `listing_has_open_report()` (definer), because a seller
  can't see other people's reports and the old inline check never matched.
- New inquiries start empty: `handoff_buyer_whatsapp` nulls `agreed_price_paise`, both WhatsApp numbers and
  `buyer_seen_at` on insert.
- `prepare_report` refuses a report with neither a listing nor an account.
- `moderation_insert` needs `moderates()` for the college of the row's subject, so audit entries can't be
  written about another college.
- `hit_rate_limit`, `expire_listings`, `purge_old_data` are not executable by `anon`/`authenticated`.
- `confirmations_insert` accepts `accepted` requests, or `closed` ones where the seller said yes (contact shared). A request closed unanswered by a sale or removal was never a handover.
- Cover versions come from `restix.event_cover_version_seq`, so a version is never reused.

Known and accepted: the `profiles` read policy is not college-scoped (one college today; scope it when
a second one is added), and a moderator can read `profile_private` rows of their own college at the database
level (the app only shows the admin the numbers).

## Ticket format and levels (migration 20261029130000)

- `events.ticket_format` (nullable, one of the listing formats): the kind of ticket the whole event
  uses. Null means "not set / it varies" and each seller picks. The Sell form starts from it; a seller
  can still choose another format for their own listing (`ticket_listings.format` is unchanged).
- Levels are the existing `ticket_types` rows (e.g. Normal, Fan pit). An event with one kind of ticket
  has a single `General` level.
- `event_suggestions.ticket_format` and `.ticket_types text[]` (at most 12, 800 characters in all): what a
  student says the event has. `approveSuggestion` publishes the event with that format and those levels
  (or `General`), live immediately. Students can insert them with their request (table insert grant);
  they're read only by the requester and moderators of that college (existing policies).
- Tests: `tests/integration/event-formats.test.ts`.


## Offer ceiling for multi-ticket deals (migration 20261210090000)

`prepare_offer` now caps an offer at the price per ticket for the quantity requested: the
listing's `bulk_price_paise` when `quantity_requested >= bulk_min_quantity`, otherwise
`asking_price_paise` (same `offer_above_asking` error). Before, a request that qualified for a
3-for-₹250 deal could agree ₹280. Test: `tests/integration/offers.test.ts` ("caps offers at the
multi-ticket deal price").

Related app-layer rules (no schema change), all in `src/server/inquiries.ts` and tested in
`tests/integration/handoff.test.ts` / `offers.test.ts`:
- Accepting a request takes the offer id the seller saw (`shownOfferId`); if the open offer
  changed since, it is refused, so a buyer can't swap in a lower offer before the tap.
- A seller's "handed over" record takes those tickets off `ticket_listings.quantity` (sold when
  none are left; a deal that no longer fits is dropped). It runs in a savepoint: if the listing
  can't change (restricted seller, event started or cancelled) the record still saves and the
  quantity stays. The request stays `accepted` either way, so both people keep the contact.
- Tickets still promised = accepted requests, minus those whose seller record says "didn't
  happen", "went wrong", or `stock_released` (already taken off the quantity). Requests on an
  ended, closed or cancelled listing can't be accepted.
- Editing a listing can't set the quantity below the tickets still promised.

## Seller replies include closed yeses (migration 20261211090000)

`seller_stats` counts a reply when the request was accepted or declined, or closed after the
seller said yes (contact shared). "Close conversation" and marking the listing sold close a
request, so those used to drop out of the seller's reply count.

## Handover stock flag (migration 20261211100000)

`transaction_confirmations.stock_released boolean not null default false`: true on a seller
record whose handover was taken off the listing's quantity in the same transaction. A check
constraint allows it only on `party = 'seller'` rows. Through the API a seller could set it on
their own record without the quantity change; that frees tickets on their own listing only,
which a "didn't happen" record already allows, so it adds no new power.

Note for app code: with postgres.js, recover from a failing statement inside a transaction with
`tx.savepoint(async (sp) => …)`. A raw `savepoint x` + `catch { rollback to savepoint x }` does not
work with this driver (the error still aborts the transaction; probe, 11 Dec 2026).

## IITs and BITS campuses (migration 20261214090000)

- `college_email_domains.include_subdomains boolean not null default false`. With it, the row
  covers addresses under the domain too (`smail.iitm.ac.in` -> IIT Madras). Sign-in picks the
  college of the longest matching domain (`complete-sign-in.ts`).
- Adds the 23 IITs and the BITS Pilani campuses at Pilani, Goa and Hyderabad (one college each;
  Dubai and WILP addresses are not included). Each domain was checked on 14 Dec 2026 (the site on
  it is the institute's own, it has its own mail servers). IIT BHU has `iitbhu.ac.in` and
  `itbhu.ac.in` (students log in with the second, per the institute's email guidelines).
- `events_slug_unique`: event slugs are unique across all colleges, because the public share
  page `/e/<slug>` has no college in it. The older `unique (college_id, slug)` stays.
- Each college sees only its own events, listings and people (existing RLS on `my_college_id()`).

## Events open to other colleges (migration 20261215090000)

- `events.audience`: `college` (default, as before), `all` (every college on ResTix) or
  `selected` (the host college plus `event_audience_colleges`). Students who can see an event can
  also sell tickets for it (`check_listing_rules` uses `college_sees_event`).
- `listing_buyer_colleges`: a seller limits a listing to some of the colleges the event is open
  to. No rows = anyone who can see the event. Rows are private to the seller and the event's
  moderators; the listing read policy reads them through `listing_open_to` (security definer),
  because a plain subquery as the viewer would see none.
- Helpers: `college_sees_event`, `college_can_buy`, `listing_open_to`, `can_see_event`,
  `listing_event`, `listing_seller`, `listing_status`.
- Moderation stays with the host college: `set_moderation_college` and `moderation_insert` now
  take the listing or event college before the user college, so the host moderators can act on a
  listing by a student from another college. Listing reports go to the host college; account
  reports need the same college or a request between the two people.
- `seller_stats` is shown to students who can see at least one of the seller's listings.
- When a moderator narrows the audience, live listings by sellers who can no longer see the event
  are paused, and pending requests from students who can no longer buy are closed.
- Policies use `(select auth.uid())` / `(select restix.my_college_id())` so they run once per query.

## Faster listing read policy (migration 20261215100000)

The moderator branch of `listings_read` ran `moderates(event_college(event_id))` for every row.
It now finds the moderated college once (`my_moderated_college()`, null for non-moderators) and
compares `event_id` against that college's events. Load test: 11,437 listings scanned as a
student went from 90 ms to 8 ms; same rows returned.

## Alerts and trust (migration 20261216090000)

| Thing | What it holds | Who can use it |
|---|---|---|
| `events.entry_rule`, `entry_note` | who gets in at the gate, as confirmed by a moderator | anyone who sees the event reads; the college's moderators write |
| `ticket_listings.confirmed_at` | when the seller last said "still have it" | set only by `confirm_listing()` (own, live listing, database time) |
| `event_wants.quantity`, `max_price_paise` | how many and up to what price | own row only; totals through `event_demand()` |
| `profile_private.email_alerts` | email alerts on or off; the sign-in code turns it on for new accounts, the column itself defaults to off | own row |
| `alert_log` | one row per alert sent (kind and thing, not the text); stops repeats, caps the day, 60 days | server only, no grants |
| `college_requests` | "add my college" from people without an account | inserted by the server; admins read and answer |

`buyer_stats(ids)` gives confirmed handovers, and only for people who sent the caller a request.
`purge_alerts()` runs daily: old alert rows go, and the contact email of an answered request is cleared.

## Platform admins, event photos, fuller requests (migration 20261216120000)

| Thing | What it holds | Who can use it |
|---|---|---|
| `admin_roles.platform` | an admin who runs every college, not only their own | set only with the database owner's rights (`npm run admin:grant -- <email> platform`); the app cannot write it |
| `events.photo`, `event_suggestions.photo` | which of the three stock photos (1-3); null = picked from the event id | as the row itself |
| `event_suggestions.audience`, `audience_college_ids` | who the student thinks the event is open to | as the row; copied to the event on approval |
| `suggestion_covers` | the student's own picture for a request, same limits as `event_covers` | read: the sender and moderators; insert: the sender while it is open; delete: moderators |

`restix.is_platform()` extends `moderates()` and `administers()`, and the read policies of `events` and
`ticket_listings`. An event never changes host college after it is created.

## Owner powers (20261216180000_owner_powers.sql)

- `admin_roles_guard_platform`, `profiles_guard_platform`: a platform admin's role and status can't be changed by any
  signed-in user, also not by a college admin at the same college. Only `npm run admin:grant` can.
- `account_activity(user)`: last sign-in and whether they finished joining, only for accounts the caller may moderate.
- `moderation_actions.action` also allows `delete_user` (`deleteStudent` in `src/server/admin.ts`, platform admin only).
- The release step (`scripts/owner.ts`) makes the only admin a platform admin, once. With several admins it changes nothing.

## Site control (20261217090000_site_control.sql)

- `site_settings`: one row; selling, requests, joining and emails on or off, and the message on every page. No grants:
  the server reads it (`src/server/site-settings.ts`) and only `src/server/owner.ts` writes it.
- `guard_paused` (listings, inquiries): the pauses hold in the database (`RX001`, `RX002`); the owner is not stopped.
- `moderation_actions.action` also allows `site_settings`, `edit_listing`, `delete_listing`, `close_deal`, `edit_user`.

- `read_deal` (20261217110000_deal_proof.sql): the owner opened a whole conversation (`dealProof`, `/admin/deals/<id>`).

## One number, closed accounts (20261218090000_one_number_closed_accounts.sql)

- `profile_private_one_number`: a WhatsApp number can be on one account only (`RX003`), checked on every write by anyone.
  A trigger rather than a unique index, so numbers that were already shared before don't stop the release.
- `profiles.closed_at`: set when someone deletes their account from the Account page. Nothing is deleted: the account
  is suspended, its tickets come down, open requests close, alerts stop, and sign-in is refused. The owner can reopen it
  (`reopenAccount`) or erase it for good (`deleteStudent`). `account_activity()` now also returns `closed_at`.

### `profiles.name_by_owner` (20261218120000_owner_names.sql)

`true` once the owner changed a person's name in the admin person page. Sign-in then stops copying the Google
name over it. No signed-in role can read or write it (no column grant); only the server's owner actions set it.

## Launch hardening and hot indexes (20261220090000_launch_hardening_and_indexes.sql)

- **Hot-table indexes**: `listings_expiring`, `listings_active_market`, `listings_active_published`,
  `profiles_college_created`, `events_upcoming`, `reports_reported_user`, `reports_reporter`,
  `alert_log_user_kind_time`, `rate_limits_window`, and `inquiries_created`.
- **`ticket_listings.has_buyer_filter`**: maintained by `sync_listing_buyer_filter()` on
  `listing_buyer_colleges` (`restix.sync_buyer_filter` internal GUC flag so `guard_listing_update()`
  does not bump `version`), allowing `listings_read` to short-circuit `listing_open_to()` when unset.
- **Closed-account & peer-admin guards**: `is_eligible()`, `can_browse()`, `is_platform()`, `moderates(uuid)`,
  and `administers(uuid)` all require `closed_at is null`. `profile_status_reason(uuid)` is scoped to self
  or `moderates(college_id)`. `college_requests` and `analytics_events` are restricted to `is_platform()`.
  `guard_peer_admin_role()` blocks non-platform college admins from creating, changing, or deleting `admin`
  rows. `guard_closed_profile()` prevents non-platform users from changing status on closed accounts.
- **Concurrency-safe WhatsApp uniqueness**: `guard_one_number()` takes `pg_advisory_xact_lock(hashtext(new.whatsapp_number))`
  so concurrent sign-ups/edits cannot race past the one-number check while closed accounts keep their number held.

## Offers RLS & trigger hardening (20261220100000_offers_rls_and_security.sql)

- **`offers_update` RLS**: requires `restix.can_browse() and restix.is_inquiry_party(inquiry_id)` in `USING`
  and `WITH CHECK`, plus `(status <> 'accepted' or restix.is_eligible())`, blocking `suspended`, `closed`,
  and `unverified` accounts from mutating offers while letting `restricted` accounts withdraw or decline.
- **`offers_insert` RLS**: re-affirms `from_user = auth.uid()`, `status = 'open'`, `decided_at is null`,
  `restix.is_eligible()`, and `restix.is_inquiry_party(inquiry_id)`.
- **`guard_offer_update()`**: enforces `restix.can_browse()` for any authenticated offer update and
  `restix.is_eligible()` for transitions to `'accepted'`.

## Verified colleges & tentative events (20261220110000_verified_colleges_and_tentative_events.sql)

- **45 verified institutions**: remaining major NITs, top IIITs, top IIMs/management schools, and liberal arts, central, state, and private universities with `include_subdomains = true` on `college_email_domains` (`on conflict do nothing` preserves existing 49 colleges).
- **`events.date_tentative boolean not null default false`**: marks fests whose exact days/times are still expected / TBA (e.g. `spring-fest-2027` and recurring Spring 2027 fests before official schedule release). When `true`, UI surfaces show `Expected · MMM YYYY` instead of unconfirmed day/time/countdown, hide the "Add to calendar" link, and `/e/[slug]/calendar.ics` returns `404`.
