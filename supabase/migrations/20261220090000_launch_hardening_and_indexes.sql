-- Launch hardening, heavy-load indexes, and RLS boundaries (20 Dec 2026).
--
-- 1. Missing hot-table indexes for browsing, expiry sweeps, alerts, reports, and admin queries.
-- 2. Short-circuit listing_open_to() via ticket_listings.has_buyer_filter so 99% of rows avoid per-row SECURITY DEFINER probes.
-- 3. Platform-admin scoping for college_requests and analytics_events, peer-admin protection on admin_roles,
--    college-scoped profile_status_reason(), and closed_at guards across auth helpers and profile updates.
-- 4. Advisory xact lock in guard_one_number() to close the concurrent TOCTOU race while keeping closed-account
--    numbers held for ban-evasion detection.

-- 1. Hot-table indexes --------------------------------------------------------
create index if not exists listings_expiring
  on restix.ticket_listings (expires_at)
  where status in ('active', 'paused', 'pending_review', 'draft');

create index if not exists listings_active_market
  on restix.ticket_listings (event_id, ticket_type_id, asking_price_paise)
  where status = 'active';

create index if not exists listings_active_published
  on restix.ticket_listings (published_at desc nulls last, created_at desc)
  where status = 'active';

create index if not exists profiles_college_created
  on restix.profiles (college_id, created_at desc);

create index if not exists events_upcoming
  on restix.events (starts_at)
  where status in ('scheduled', 'postponed');

create index if not exists reports_reported_user
  on restix.reports (reported_user_id)
  where reported_user_id is not null;

create index if not exists reports_reporter
  on restix.reports (reporter_id)
  where reporter_id is not null;

create index if not exists alert_log_user_kind_time
  on restix.alert_log (user_id, kind, created_at desc)
  where user_id is not null;

create index if not exists rate_limits_window
  on restix.rate_limits (window_start);

create index if not exists inquiries_created
  on restix.inquiries (created_at);

-- 2. Short-circuit listing_open_to() on listings_read -------------------------
alter table restix.ticket_listings
  add column if not exists has_buyer_filter boolean not null default false;

create or replace function restix.guard_listing_update() returns trigger
language plpgsql security definer set search_path = restix, pg_temp as $$
declare
  v_mod boolean := auth.uid() is null or restix.moderates(restix.event_college(old.event_id));
begin
  -- Internal flag sync from listing_buyer_colleges trigger or migration backfill: never bumps version.
  if current_setting('restix.sync_buyer_filter', true) = '1' then
    return new;
  end if;
  if new.seller_id <> old.seller_id or new.event_id <> old.event_id or new.created_at <> old.created_at then
    raise exception 'listing ownership, event and creation time are immutable' using errcode = '42501';
  end if;
  if new.version <> old.version + 1 then
    raise exception 'listing version must increase by exactly one' using errcode = '40001';
  end if;

  if not v_mod then
    if new.status in ('removed', 'rejected') and new.status <> old.status then
      raise exception 'only moderators can remove or reject listings' using errcode = '42501';
    end if;
    if old.status in ('removed', 'sold', 'unavailable', 'expired') and new.status <> old.status then
      raise exception 'this listing is closed' using errcode = '42501';
    end if;
    if new.status = 'active' and old.status <> 'active' and old.status not in ('draft', 'paused') then
      raise exception 'listings under review or rejected are published by a moderator' using errcode = '42501';
    end if;
    if new.reviewed_by is distinct from old.reviewed_by or new.reviewed_at is distinct from old.reviewed_at then
      raise exception 'review fields are set by moderators only' using errcode = '42501';
    end if;
    if not restix.is_eligible() then
      if new.status not in ('paused', 'sold', 'unavailable', 'draft')
         or (new.ticket_type_id, new.format, new.quantity, new.asking_price_paise, new.original_price_paise,
             new.price_negotiable, new.handover_method, new.meetup_area, new.handover_notes, new.seller_notes,
             new.expires_at, new.bulk_min_quantity, new.bulk_price_paise)
            is distinct from
            (old.ticket_type_id, old.format, old.quantity, old.asking_price_paise, old.original_price_paise,
             old.price_negotiable, old.handover_method, old.meetup_area, old.handover_notes, old.seller_notes,
             old.expires_at, old.bulk_min_quantity, old.bulk_price_paise) then
        raise exception 'restricted accounts can only pause or close listings' using errcode = '42501';
      end if;
    end if;
    if new.status = 'active' and old.status <> 'active' then
      new.published_at := coalesce(old.published_at, now());
    elsif new.published_at is distinct from old.published_at then
      raise exception 'published_at is set by the server' using errcode = '42501';
    end if;
  end if;

  if new.status in ('active', 'pending_review', 'paused') and old.status <> 'expired' then
    perform restix.check_listing_rules(new.event_id, new.ticket_type_id, new.status, new.asking_price_paise,
                                       new.original_price_paise, new.expires_at);
  end if;
  new.updated_at := now();
  return new;
end $$;

-- Backfill existing rows safely under the internal sync flag so guard_listing_update doesn't reject version.
do $$
begin
  perform set_config('restix.sync_buyer_filter', '1', true);
  update restix.ticket_listings l
  set has_buyer_filter = exists (
    select 1 from restix.listing_buyer_colleges b where b.listing_id = l.id
  )
  where exists (select 1 from restix.listing_buyer_colleges b where b.listing_id = l.id);
  perform set_config('restix.sync_buyer_filter', '', true);
end $$;

create or replace function restix.sync_listing_buyer_filter() returns trigger
language plpgsql security definer set search_path = restix, pg_temp as $$
declare
  target uuid := case when tg_op = 'DELETE' then old.listing_id else new.listing_id end;
begin
  perform set_config('restix.sync_buyer_filter', '1', true);
  update restix.ticket_listings
  set has_buyer_filter = exists (select 1 from restix.listing_buyer_colleges b where b.listing_id = target)
  where id = target;
  perform set_config('restix.sync_buyer_filter', '', true);
  return null;
end $$;
revoke all on function restix.sync_listing_buyer_filter() from public;

drop trigger if exists listing_buyer_colleges_sync_filter on restix.listing_buyer_colleges;
create trigger listing_buyer_colleges_sync_filter
  after insert or delete on restix.listing_buyer_colleges
  for each row execute function restix.sync_listing_buyer_filter();

-- 3. Auth helpers: enforce closed_at is null + college-scoped status_reason ---
create or replace function restix.is_eligible() returns boolean
language sql stable security definer set search_path = restix, pg_temp as $$
  select exists (
    select 1 from restix.profiles
    where id = auth.uid() and email_verified_at is not null and status = 'active' and closed_at is null
  );
$$;

create or replace function restix.can_browse() returns boolean
language sql stable security definer set search_path = restix, pg_temp as $$
  select exists (
    select 1 from restix.profiles
    where id = auth.uid() and email_verified_at is not null and status in ('active', 'restricted') and closed_at is null
  );
$$;

create or replace function restix.is_platform() returns boolean
language sql stable security definer set search_path = restix, pg_temp as $$
  select exists (
    select 1 from restix.admin_roles r join restix.profiles p on p.id = r.user_id
    where r.user_id = auth.uid() and r.platform and r.role = 'admin' and p.status = 'active' and p.closed_at is null
  );
$$;

create or replace function restix.moderates(p_college uuid) returns boolean
language sql stable security definer set search_path = restix, pg_temp as $$
  select exists (
    select 1 from restix.admin_roles r join restix.profiles p on p.id = r.user_id
    where r.user_id = auth.uid() and p.status = 'active' and p.closed_at is null
      and (p.college_id = p_college or (r.platform and r.role = 'admin'))
  );
$$;

create or replace function restix.administers(p_college uuid) returns boolean
language sql stable security definer set search_path = restix, pg_temp as $$
  select exists (
    select 1 from restix.admin_roles r join restix.profiles p on p.id = r.user_id
    where r.user_id = auth.uid() and r.role = 'admin' and p.status = 'active' and p.closed_at is null
      and (p.college_id = p_college or r.platform)
  );
$$;

create or replace function restix.profile_status_reason(p_user uuid) returns text
language sql stable security definer set search_path = restix, pg_temp as $$
  select status_reason from restix.profiles
  where id = p_user and (p_user = auth.uid() or restix.moderates(college_id));
$$;

-- Updated listings_read with has_buyer_filter short-circuit
drop policy if exists listings_read on restix.ticket_listings;
create policy listings_read on restix.ticket_listings for select to authenticated
  using (
    seller_id = (select auth.uid())
    or (select restix.is_platform())
    or event_id in (select e.id from restix.events e where e.college_id = (select restix.my_moderated_college()))
    or ((select restix.can_browse())
        and status in ('active', 'paused', 'sold', 'unavailable', 'expired')
        and exists (select 1 from restix.events e where e.id = ticket_listings.event_id)
        and (not ticket_listings.has_buyer_filter
             or restix.listing_open_to(ticket_listings.id, (select restix.my_college_id()))))
  );

-- Platform-only RLS for college_requests and analytics_events
drop policy if exists college_requests_read on restix.college_requests;
create policy college_requests_read on restix.college_requests for select to authenticated
  using ((select restix.is_platform()));

drop policy if exists college_requests_update on restix.college_requests;
create policy college_requests_update on restix.college_requests for update to authenticated
  using ((select restix.is_platform())) with check ((select restix.is_platform()));

drop policy if exists analytics_read on restix.analytics_events;
create policy analytics_read on restix.analytics_events for select to authenticated
  using ((select restix.is_platform()));

-- Non-platform college admins cannot create, alter, or delete peer admin rows (trigger raises 42501 explicitly)
create or replace function restix.guard_peer_admin_role() returns trigger
language plpgsql security definer set search_path = restix, pg_temp as $$
declare
  touches_admin boolean := (tg_op in ('UPDATE', 'DELETE') and old.role = 'admin')
                        or (tg_op in ('INSERT', 'UPDATE') and new.role = 'admin');
begin
  if auth.uid() is not null and touches_admin and not restix.is_platform() then
    raise exception 'only the platform owner can grant, change or remove an admin role' using errcode = '42501';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
revoke all on function restix.guard_peer_admin_role() from public;

drop trigger if exists admin_roles_guard_peer_admin on restix.admin_roles;
create trigger admin_roles_guard_peer_admin
  before insert or update or delete on restix.admin_roles
  for each row execute function restix.guard_peer_admin_role();

-- Closed accounts can only be reopened by the platform owner (asSystem -> reopenAccount)
create or replace function restix.guard_closed_profile() returns trigger
language plpgsql security definer set search_path = restix, pg_temp as $$
begin
  if auth.uid() is not null and old.closed_at is not null and new.status is distinct from old.status then
    raise exception 'a closed account can only be reopened by the platform owner' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function restix.guard_closed_profile() from public;

drop trigger if exists profiles_guard_closed on restix.profiles;
create trigger profiles_guard_closed before update on restix.profiles
  for each row execute function restix.guard_closed_profile();

-- 4. Advisory lock in guard_one_number() (keeps closed-account numbers held) --
create or replace function restix.guard_one_number() returns trigger
language plpgsql security definer set search_path = restix, pg_temp as $$
begin
  if new.whatsapp_number is not null
     and (tg_op = 'INSERT' or new.whatsapp_number is distinct from old.whatsapp_number) then
    perform pg_advisory_xact_lock(hashtext(new.whatsapp_number));
    if exists (select 1 from restix.profile_private o where o.whatsapp_number = new.whatsapp_number and o.user_id <> new.user_id) then
      raise exception 'that number is on another account' using errcode = 'RX003';
    end if;
  end if;
  return new;
end $$;
