-- Alerts, college requests and four small trust signals (16 Dec 2026).
--
-- 1. Entry rules: what a moderator has confirmed about who gets in at the gate.
-- 2. "Still have it?": sellers confirm a listing close to the event.
-- 3. Buyer track record: handovers both sides confirmed, shown to a seller who has a request.
-- 4. Wants carry a quantity and a top price; only anonymous totals leave the table.
-- 5. Email alerts: off until a person turns them on. alert_log stops repeats and caps sending.
-- 6. College requests from the public sign-in page.

-- 1. Entry rules -------------------------------------------------------------
alter table restix.events
  add column entry_rule text not null default 'unconfirmed'
    check (entry_rule in ('unconfirmed', 'host_only', 'any_college_id', 'ticket_only')),
  add column entry_note text check (char_length(entry_note) <= 200);

-- 2. Still have it? ----------------------------------------------------------
alter table restix.ticket_listings add column confirmed_at timestamptz;

-- The time always comes from the database, so nobody can post-date it.
create or replace function restix.confirm_listing(p_listing uuid) returns boolean
language plpgsql security definer set search_path = restix, pg_temp as $$
begin
  update restix.ticket_listings
  set confirmed_at = now(), version = version + 1
  where id = p_listing and seller_id = auth.uid() and status = 'active' and expires_at > now();
  return found;
end $$;

-- 3. Buyer track record ------------------------------------------------------
-- Only for people who have actually sent the caller a request.
create or replace function restix.buyer_stats(p_buyers uuid[])
returns table (buyer_id uuid, handovers integer)
language sql stable security definer set search_path = restix, pg_temp as $$
  select b.id, (
    select count(*)::int from restix.inquiries i
    where (i.buyer_id = b.id or i.seller_id = b.id)
      and exists (select 1 from restix.transaction_confirmations c where c.inquiry_id = i.id and c.party = 'buyer' and c.outcome = 'completed')
      and exists (select 1 from restix.transaction_confirmations c where c.inquiry_id = i.id and c.party = 'seller' and c.outcome = 'completed'))
  from unnest(p_buyers) as b(id)
  where exists (select 1 from restix.inquiries q where q.buyer_id = b.id and q.seller_id = auth.uid())
$$;

-- 4. Wanted posts ------------------------------------------------------------
alter table restix.event_wants
  add column quantity smallint not null default 1 check (quantity between 1 and 10),
  add column max_price_paise integer check (max_price_paise between 100 and 10000000);

create policy event_wants_update on restix.event_wants for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and restix.can_browse());
grant update (quantity, max_price_paise) on restix.event_wants to authenticated;

-- How many people want tickets, how many tickets, and their top prices without names (highest first).
create or replace function restix.event_demand(p_event uuid)
returns table (people integer, tickets integer, budgets integer[])
language sql stable security definer set search_path = restix, pg_temp as $$
  select count(*)::int, coalesce(sum(w.quantity), 0)::int,
         coalesce(array_agg(w.max_price_paise order by w.max_price_paise desc) filter (where w.max_price_paise is not null), '{}')
  from restix.event_wants w
  where w.event_id = p_event and w.user_id <> auth.uid()
    and restix.college_sees_event(p_event, restix.my_college_id())
$$;

-- 5. Email alerts ------------------------------------------------------------
alter table restix.profile_private add column email_alerts boolean not null default false;
grant update (email_alerts) on restix.profile_private to authenticated;

create table restix.alert_log (
  id          uuid primary key default gen_random_uuid(),
  -- Null for alerts to the people running ResTix.
  user_id     uuid references restix.profiles(id) on delete cascade,
  kind        text not null check (char_length(kind) <= 60),
  ref         text not null check (char_length(ref) <= 120),
  status      text not null default 'sending' check (status in ('sending', 'sent', 'failed')),
  error       text check (char_length(error) <= 300),
  created_at  timestamptz not null default now()
);
-- One alert per person, kind and thing.
create unique index alert_log_once on restix.alert_log (coalesce(user_id, '00000000-0000-0000-0000-000000000000'::uuid), kind, ref);
create index alert_log_recent on restix.alert_log (created_at);
-- No policies and no grants: only the server reads or writes it.
alter table restix.alert_log enable row level security;

-- 6. College requests --------------------------------------------------------
create table restix.college_requests (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (char_length(btrim(name)) between 3 and 120),
  email_domain  text check (email_domain ~ '^[a-z0-9.-]{4,100}$'),
  -- Optional, only to tell them when their college is in. Cleared once that's done.
  contact_email text check (char_length(contact_email) <= 200),
  status        text not null default 'open' check (status in ('open', 'added', 'declined')),
  decided_by    uuid references restix.profiles(id) on delete set null,
  decided_at    timestamptz,
  created_at    timestamptz not null default now()
);
create index college_requests_queue on restix.college_requests (status, created_at desc);
alter table restix.college_requests enable row level security;
create policy college_requests_read on restix.college_requests for select to authenticated using (restix.is_admin());
create policy college_requests_update on restix.college_requests for update to authenticated
  using (restix.is_admin()) with check (restix.is_admin());
grant select on restix.college_requests to authenticated;
grant update (status, contact_email, decided_by, decided_at) on restix.college_requests to authenticated;

-- Privacy promises: decided requests lose the contact email, old ones and old alert rows go.
create or replace function restix.purge_alerts() returns void
language sql security definer set search_path = restix, pg_temp as $$
  delete from restix.alert_log where created_at < now() - interval '60 days';
  update restix.college_requests set contact_email = null where contact_email is not null and (status <> 'open' or created_at < now() - interval '180 days');
$$;

revoke all on function restix.confirm_listing(uuid), restix.buyer_stats(uuid[]), restix.event_demand(uuid), restix.purge_alerts() from public;
revoke all on table restix.alert_log, restix.college_requests from public;
grant execute on function restix.confirm_listing(uuid), restix.buyer_stats(uuid[]), restix.event_demand(uuid) to authenticated;
