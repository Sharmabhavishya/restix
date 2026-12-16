-- Faster listing read policy (load test, 15 Dec 2026). The moderator branch called
-- restix.moderates(restix.event_college(event_id)) for every row, two nested lookups per listing,
-- even for students who moderate nothing: about 90 ms per 11,000 rows scanned. Now the moderated
-- college is found once per query (null for everyone else), and each row is compared against the
-- events of that college with a hashed lookup. Same rule as before: a moderator sees every
-- listing of an event their own college runs.

create or replace function restix.my_moderated_college() returns uuid
language sql stable security definer set search_path = restix, pg_temp as $$
  select p.college_id from restix.admin_roles r join restix.profiles p on p.id = r.user_id
  where r.user_id = auth.uid() and p.status = 'active';
$$;
grant execute on function restix.my_moderated_college() to authenticated;

drop policy if exists listings_read on restix.ticket_listings;
create policy listings_read on restix.ticket_listings for select to authenticated
  using (
    seller_id = (select auth.uid())
    or event_id in (select e.id from restix.events e where e.college_id = (select restix.my_moderated_college()))
    or ((select restix.can_browse())
        and status in ('active', 'paused', 'sold', 'unavailable', 'expired')
        and exists (select 1 from restix.events e where e.id = ticket_listings.event_id)
        and restix.listing_open_to(ticket_listings.id, (select restix.my_college_id())))
  );
