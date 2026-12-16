-- Events open to other colleges, and listings limited to chosen colleges.
--
-- 1. events.audience: who can see an event and buy tickets for it.
--      college   only students of the college that owns the event (the default, as before)
--      all       students of every college on ResTix
--      selected  the owning college plus the colleges in event_audience_colleges
--    Students who can see an event can also sell tickets for it.
-- 2. listing_buyer_colleges: a seller can limit a listing to some of the colleges the event is
--    open to. No rows means anyone who can see the event. A college that the event no longer
--    includes cannot see the listing even when it is listed here (both rules apply).
-- 3. Moderation of a listing stays with the college that owns the event, also when the seller is
--    from another college. Reports about a listing go to that college as well.
-- 4. Hot policies call auth.uid() and restix.my_college_id() through a scalar subquery, so
--    Postgres evaluates them once per query instead of once per row.

alter table restix.events
  add column audience text not null default 'college' check (audience in ('college', 'all', 'selected'));

create table restix.event_audience_colleges (
  event_id    uuid not null references restix.events(id) on delete cascade,
  college_id  uuid not null references restix.colleges(id) on delete cascade,
  primary key (event_id, college_id)
);
create index event_audience_colleges_college on restix.event_audience_colleges (college_id);

create table restix.listing_buyer_colleges (
  listing_id  uuid not null references restix.ticket_listings(id) on delete cascade,
  college_id  uuid not null references restix.colleges(id) on delete cascade,
  primary key (listing_id, college_id)
);

alter table restix.event_audience_colleges enable row level security;
alter table restix.listing_buyer_colleges  enable row level security;

-- ---------------------------------------------------------------------------
-- Helpers (security definer: they read rows the caller may not see)
-- ---------------------------------------------------------------------------

create or replace function restix.college_sees_event(p_event uuid, p_college uuid) returns boolean
language sql stable security definer set search_path = restix, pg_temp as $$
  select exists (
    select 1 from restix.events e
    where e.id = p_event
      and (e.college_id = p_college
           or e.audience = 'all'
           or (e.audience = 'selected'
               and exists (select 1 from restix.event_audience_colleges a where a.event_id = e.id and a.college_id = p_college)))
  );
$$;

create or replace function restix.college_can_buy(p_listing uuid, p_college uuid) returns boolean
language sql stable security definer set search_path = restix, pg_temp as $$
  select exists (
    select 1 from restix.ticket_listings l
    where l.id = p_listing
      and restix.college_sees_event(l.event_id, p_college)
      and (not exists (select 1 from restix.listing_buyer_colleges b where b.listing_id = l.id)
           or exists (select 1 from restix.listing_buyer_colleges b where b.listing_id = l.id and b.college_id = p_college))
  );
$$;

-- The listing college filter alone (no rows = open to all). Security definer: the filter rows are
-- private to the seller and moderators, so a policy subquery as the viewer would see none.
create or replace function restix.listing_open_to(p_listing uuid, p_college uuid) returns boolean
language sql stable security definer set search_path = restix, pg_temp as $$
  select not exists (select 1 from restix.listing_buyer_colleges b where b.listing_id = p_listing)
      or exists (select 1 from restix.listing_buyer_colleges b where b.listing_id = p_listing and b.college_id = p_college);
$$;

create or replace function restix.can_see_event(p_event uuid) returns boolean
language sql stable security definer set search_path = restix, pg_temp as $$
  select restix.college_sees_event(p_event, restix.my_college_id());
$$;

create or replace function restix.listing_event(p_listing uuid) returns uuid
language sql stable security definer set search_path = restix, pg_temp as $$
  select event_id from restix.ticket_listings where id = p_listing;
$$;

grant execute on function restix.college_sees_event(uuid, uuid), restix.college_can_buy(uuid, uuid),
  restix.listing_open_to(uuid, uuid), restix.can_see_event(uuid), restix.listing_event(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Policies
-- ---------------------------------------------------------------------------

drop policy if exists events_read on restix.events;
create policy events_read on restix.events for select to authenticated
  using (
    college_id = (select restix.my_college_id())
    or audience = 'all'
    or (audience = 'selected'
        and exists (select 1 from restix.event_audience_colleges a
                    where a.event_id = events.id and a.college_id = (select restix.my_college_id())))
  );

-- Ticket levels and covers follow the event (the subquery sees only events the caller can see).
drop policy if exists ticket_types_read on restix.ticket_types;
create policy ticket_types_read on restix.ticket_types for select to authenticated
  using (exists (select 1 from restix.events e where e.id = ticket_types.event_id));

drop policy if exists event_covers_read on restix.event_covers;
create policy event_covers_read on restix.event_covers for select to authenticated
  using (exists (select 1 from restix.events e where e.id = event_covers.event_id));

-- Listings: the seller, the moderators of the event college, and students who can see the event
-- and are not left out by the listing college filter.
drop policy if exists listings_read on restix.ticket_listings;
create policy listings_read on restix.ticket_listings for select to authenticated
  using (
    seller_id = (select auth.uid())
    or restix.moderates(restix.event_college(event_id))
    or ((select restix.can_browse())
        and status in ('active', 'paused', 'sold', 'unavailable', 'expired')
        and exists (select 1 from restix.events e where e.id = ticket_listings.event_id)
        and restix.listing_open_to(ticket_listings.id, (select restix.my_college_id())))
  );

drop policy if exists inquiries_insert on restix.inquiries;
create policy inquiries_insert on restix.inquiries for insert to authenticated
  with check (
    buyer_id = auth.uid()
    and restix.is_eligible()
    and status = 'pending'
    and seller_contact_shared is null
    and responded_at is null
    and exists (
      select 1 from restix.ticket_listings l join restix.events e on e.id = l.event_id
      where l.id = inquiries.listing_id and l.seller_id = inquiries.seller_id and l.seller_id <> auth.uid()
        and l.status = 'active' and l.expires_at > now()
        and restix.college_can_buy(l.id, restix.my_college_id())
        and e.status in ('scheduled', 'postponed') and coalesce(e.ends_at, e.starts_at) > now()
    )
  );

-- Which colleges an event is open to: readable by any signed-in student, written by the
-- moderators of the college that owns the event.
create policy event_audience_read on restix.event_audience_colleges for select to authenticated using (true);
create policy event_audience_write on restix.event_audience_colleges for all to authenticated
  using (restix.moderates(restix.event_college(event_id)))
  with check (restix.moderates(restix.event_college(event_id)) and college_id <> restix.event_college(event_id));

-- A listing college filter: the seller sets it (only to colleges the event is open to), the
-- seller and the event moderators can read it. These policies read the listing through a
-- security definer helper: the listing read policy itself looks at this table, so a plain
-- subquery on ticket_listings here would loop.
create or replace function restix.listing_seller(p_listing uuid) returns uuid
language sql stable security definer set search_path = restix, pg_temp as $$
  select seller_id from restix.ticket_listings where id = p_listing;
$$;
create or replace function restix.listing_status(p_listing uuid) returns text
language sql stable security definer set search_path = restix, pg_temp as $$
  select status from restix.ticket_listings where id = p_listing;
$$;
grant execute on function restix.listing_seller(uuid), restix.listing_status(uuid) to authenticated;

create policy listing_buyers_read on restix.listing_buyer_colleges for select to authenticated
  using (restix.listing_seller(listing_id) = auth.uid() or restix.moderates(restix.listing_college(listing_id)));
create policy listing_buyers_insert on restix.listing_buyer_colleges for insert to authenticated
  with check (
    restix.is_eligible()
    and restix.listing_seller(listing_id) = auth.uid()
    and restix.listing_status(listing_id) in ('draft', 'pending_review', 'active', 'paused')
    and restix.college_sees_event(restix.listing_event(listing_id), college_id)
  );
create policy listing_buyers_delete on restix.listing_buyer_colleges for delete to authenticated
  using (restix.listing_seller(listing_id) = auth.uid());

grant select on restix.event_audience_colleges to authenticated;
grant insert, delete on restix.event_audience_colleges to authenticated;
grant select, insert, delete on restix.listing_buyer_colleges to authenticated;

-- Moderation log: a listing or event decides the college before the user does, so the
-- moderators of an event college can act on a listing by a student from another college.
drop policy if exists moderation_insert on restix.moderation_actions;
create policy moderation_insert on restix.moderation_actions for insert to authenticated
  with check (
    actor_id = auth.uid()
    and restix.moderates(coalesce(restix.listing_college(listing_id), restix.event_college(event_id),
                                  restix.user_college(user_id), restix.user_college(actor_id)))
  );

create or replace function restix.set_moderation_college() returns trigger
language plpgsql security definer set search_path = restix, pg_temp as $$
begin
  new.college_id := coalesce(
    restix.listing_college(new.listing_id),
    restix.event_college(new.event_id),
    restix.user_college(new.user_id),
    restix.user_college(new.actor_id)
  );
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Functions with a college rule
-- ---------------------------------------------------------------------------

-- Selling: the seller must be able to see the event (own college, or an event open to them).
create or replace function restix.check_listing_rules(p_event uuid, p_ticket_type uuid, p_status text, p_asking integer,
                                                      p_original integer, p_expires timestamptz) returns void
language plpgsql stable security definer set search_path = restix, pg_temp as $$
declare
  e record;
  v_face integer;
  v_close timestamptz;
begin
  select * into e from restix.events where id = p_event;
  if not found then raise exception 'event not found' using errcode = '23503'; end if;
  select face_value_paise into v_face from restix.ticket_types where id = p_ticket_type and event_id = p_event;
  if not found then raise exception 'ticket type does not belong to this event' using errcode = '23514'; end if;
  if auth.uid() is not null and not restix.college_sees_event(p_event, restix.my_college_id()) then
    raise exception 'event belongs to another college' using errcode = '42501';
  end if;
  v_close := coalesce(e.ends_at, e.starts_at);
  if p_expires > v_close then raise exception 'listing cannot outlive the event' using errcode = '23514'; end if;

  if p_status in ('active', 'pending_review', 'paused') then
    if e.status not in ('scheduled', 'postponed') or v_close <= now() then
      raise exception 'event is not open for listings' using errcode = '23514';
    end if;
    if e.transfer_policy = 'prohibited' then
      raise exception 'resale is not allowed for this event' using errcode = '23514';
    end if;
    if e.transfer_policy = 'unknown' and p_status = 'active' then
      raise exception 'listings for events with an unconfirmed policy need review' using errcode = '23514';
    end if;
    if e.transfer_policy = 'face_value_only' then
      if p_original is null or p_asking > p_original or (v_face is not null and p_asking > v_face) then
        raise exception 'this event only allows resale at face value' using errcode = '23514';
      end if;
    end if;
  end if;
end $$;

-- Want counts for any event the caller can see.
create or replace function restix.event_want_counts(p_events uuid[]) returns table (event_id uuid, wants integer)
language sql stable security definer set search_path = restix, pg_temp as $$
  select w.event_id, count(*)::int
  from restix.event_wants w
  where w.event_id = any(p_events) and restix.can_see_event(w.event_id)
  group by w.event_id
$$;

-- A seller track record: shown to students of the same college, and to students who can see at
-- least one of the seller listings (a seller from another college on an open event).
create or replace function restix.seller_stats(p_seller uuid)
returns table (handovers integer, replies integer, median_reply_minutes integer)
language sql stable security definer set search_path = restix, pg_temp as $$
  select
    (select count(*)::int from restix.inquiries i
      where i.seller_id = p_seller
        and exists (select 1 from restix.transaction_confirmations c
                     where c.inquiry_id = i.id and c.party = 'buyer' and c.outcome = 'completed')
        and exists (select 1 from restix.transaction_confirmations c
                     where c.inquiry_id = i.id and c.party = 'seller' and c.outcome = 'completed')),
    r.n,
    r.median
  from (
    select count(*)::int as n,
           (percentile_cont(0.5) within group (order by extract(epoch from i.responded_at - i.created_at)) / 60)::int as median
    from restix.inquiries i
    where i.seller_id = p_seller and i.responded_at is not null
      and (i.status in ('accepted', 'declined')
           or (i.status = 'closed' and (i.seller_whatsapp is not null or i.seller_contact_shared is not null)))
      and i.created_at > now() - interval '120 days'
  ) r
  where restix.user_college(p_seller) = restix.my_college_id()
     or exists (select 1 from restix.ticket_listings l
                where l.seller_id = p_seller
                  and l.status in ('active', 'paused', 'sold', 'unavailable', 'expired')
                  and restix.college_can_buy(l.id, restix.my_college_id()))
$$;

-- Reports: a listing report goes to the college that owns the event, and the reporter must be
-- able to see the listing. An account report goes to that account college; it needs the same
-- college, or a request between the two people.
create or replace function restix.prepare_report() returns trigger
language plpgsql security definer set search_path = restix, pg_temp as $$
declare
  l record;
  v_college uuid := coalesce(restix.my_college_id(), restix.user_college(new.reporter_id));
begin
  new.college_id := v_college;
  if new.listing_id is not null then
    select x.*, e.name as event_name, e.college_id as event_college, t.name as type_name, p.display_name as seller_name
      into l
      from restix.ticket_listings x
      join restix.events e on e.id = x.event_id
      join restix.ticket_types t on t.id = x.ticket_type_id
      join restix.profiles p on p.id = x.seller_id
     where x.id = new.listing_id;
    if not found or not restix.college_can_buy(new.listing_id, v_college) then
      raise exception 'listing not found' using errcode = '42501';
    end if;
    if l.seller_id = new.reporter_id then
      raise exception 'you cannot report your own listing' using errcode = '42501';
    end if;
    new.college_id := l.event_college;
    new.reported_user_id := l.seller_id;
    new.target_snapshot := jsonb_build_object(
      'event', l.event_name, 'ticketType', l.type_name, 'format', l.format, 'askingPricePaise', l.asking_price_paise,
      'quantity', l.quantity, 'status', l.status, 'sellerName', l.seller_name, 'sellerNotes', l.seller_notes);
  elsif new.reported_user_id is not null then
    if new.reported_user_id = new.reporter_id
       or (restix.user_college(new.reported_user_id) is distinct from v_college
           and not exists (select 1 from restix.inquiries i
                           where (i.buyer_id = new.reporter_id and i.seller_id = new.reported_user_id)
                              or (i.seller_id = new.reporter_id and i.buyer_id = new.reported_user_id))) then
      raise exception 'account not found' using errcode = '42501';
    end if;
    new.college_id := restix.user_college(new.reported_user_id);
    new.target_snapshot := jsonb_build_object('userName',
      (select display_name from restix.profiles where id = new.reported_user_id));
  else
    raise exception 'a report needs a listing or an account' using errcode = '23514';
  end if;
  return new;
end $$;
