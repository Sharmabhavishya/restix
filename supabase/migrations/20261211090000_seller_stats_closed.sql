-- Seller track record: a "yes" that was later closed (handed over, conversation closed, listing
-- sold) still counts as a reply. Before, only requests still marked accepted or declined counted,
-- so a seller who closed out deals looked less responsive. Same function as 20261027100000_wants_trust_drops.sql otherwise.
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
$$;
