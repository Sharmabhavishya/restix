-- ResTix runs at many colleges (16 Dec 2026): the people who run it can moderate all of them, events
-- keep the photo someone picked, and event requests carry everything an event needs.
--
-- 1. admin_roles.platform: an admin of the whole site, not just their own college. Set only from the
--    command line (npm run admin:grant -- <email> platform); no signed-in user can grant it.
-- 2. events.photo: which of the default photos for its kind an event uses (lib/event-photos.ts).
-- 3. Event requests: photo, who it should be open to, and an optional picture that a moderator sees
--    before anyone else does.

-- 1. Platform admins ----------------------------------------------------------
alter table restix.admin_roles add column platform boolean not null default false,
  add constraint admin_roles_platform_is_admin check (not platform or role = 'admin');
-- The table-wide insert right would let a college admin write platform = true. Name the columns instead.
revoke insert on restix.admin_roles from authenticated;
grant insert (user_id, role, granted_by) on restix.admin_roles to authenticated;

create or replace function restix.is_platform() returns boolean
language sql stable security definer set search_path = restix, pg_temp as $$
  select exists (select 1 from restix.admin_roles r join restix.profiles p on p.id = r.user_id
                 where r.user_id = auth.uid() and r.platform and r.role = 'admin' and p.status = 'active');
$$;
revoke all on function restix.is_platform() from public;
grant execute on function restix.is_platform() to authenticated;

create or replace function restix.moderates(p_college uuid) returns boolean
language sql stable security definer set search_path = restix, pg_temp as $$
  select exists (
    select 1 from restix.admin_roles r join restix.profiles p on p.id = r.user_id
    where r.user_id = auth.uid() and p.status = 'active' and (p.college_id = p_college or (r.platform and r.role = 'admin'))
  );
$$;

create or replace function restix.administers(p_college uuid) returns boolean
language sql stable security definer set search_path = restix, pg_temp as $$
  select exists (
    select 1 from restix.admin_roles r join restix.profiles p on p.id = r.user_id
    where r.user_id = auth.uid() and r.role = 'admin' and p.status = 'active' and (p.college_id = p_college or r.platform)
  );
$$;

-- Same policy as 20261215100000_listing_policy_speed.sql plus platform admins.
drop policy if exists listings_read on restix.ticket_listings;
create policy listings_read on restix.ticket_listings for select to authenticated
  using (
    seller_id = (select auth.uid())
    or (select restix.is_platform())
    or event_id in (select e.id from restix.events e where e.college_id = (select restix.my_moderated_college()))
    or ((select restix.can_browse())
        and status in ('active', 'paused', 'sold', 'unavailable', 'expired')
        and exists (select 1 from restix.events e where e.id = ticket_listings.event_id)
        and restix.listing_open_to(ticket_listings.id, (select restix.my_college_id())))
  );

-- Same as 20261215090000_open_events.sql plus platform admins (ticket levels and covers follow the event).
drop policy if exists events_read on restix.events;
create policy events_read on restix.events for select to authenticated
  using (
    college_id = (select restix.my_college_id())
    or audience = 'all'
    or (select restix.is_platform())
    or (audience = 'selected'
        and exists (select 1 from restix.event_audience_colleges a
                    where a.event_id = events.id and a.college_id = (select restix.my_college_id())))
  );

-- 2. Photos -------------------------------------------------------------------
alter table restix.events add column photo smallint check (photo between 1 and 3);

-- 3. Requests -----------------------------------------------------------------
alter table restix.event_suggestions
  add column photo smallint check (photo between 1 and 3),
  add column audience text not null default 'college' check (audience in ('college', 'all', 'selected')),
  add column audience_college_ids uuid[] not null default '{}' check (cardinality(audience_college_ids) <= 60);

create table restix.suggestion_covers (
  suggestion_id uuid primary key references restix.event_suggestions(id) on delete cascade,
  -- The same limits as event_covers, so a picture that got in here can always move there.
  image         bytea not null check (octet_length(image) between 100 and 1500000),
  width         integer not null check (width between 1 and 4000),
  height        integer not null check (height between 1 and 4000),
  blur          text not null check (blur like 'data:image/webp;base64,%' and char_length(blur) <= 4000)
);
alter table restix.suggestion_covers enable row level security;
create policy suggestion_covers_read on restix.suggestion_covers for select to authenticated
  using (exists (select 1 from restix.event_suggestions s where s.id = suggestion_id
                 and (s.suggested_by = (select auth.uid()) or restix.moderates(s.college_id))));
create policy suggestion_covers_insert on restix.suggestion_covers for insert to authenticated
  with check (exists (select 1 from restix.event_suggestions s where s.id = suggestion_id
                      and s.suggested_by = (select auth.uid()) and s.status = 'open'));
create policy suggestion_covers_delete on restix.suggestion_covers for delete to authenticated
  using (exists (select 1 from restix.event_suggestions s where s.id = suggestion_id and restix.moderates(s.college_id)));
revoke all on table restix.suggestion_covers from public;
grant select, insert, delete on restix.suggestion_covers to authenticated;
