-- Offers on a request that qualifies for the listing multi-ticket deal are capped at the deal
-- price, not the single-ticket asking price (QA, 10 Dec 2026: an offer of Rs 280 against a 3-for-Rs 250
-- deal was accepted). Same function as 20261027050000_offers.sql otherwise.
create or replace function restix.prepare_offer() returns trigger
language plpgsql security definer set search_path = restix, pg_temp as $$
declare
  c record;
  v_cap integer;
  v_unit integer;
begin
  select i.status, i.buyer_id, i.seller_id, i.agreed_price_paise, i.quantity_requested,
         l.status as listing_status, l.asking_price_paise, l.original_price_paise, l.price_negotiable,
         l.bulk_min_quantity, l.bulk_price_paise,
         e.transfer_policy, t.face_value_paise
    into c
    from restix.inquiries i
    join restix.ticket_listings l on l.id = i.listing_id
    join restix.events e on e.id = l.event_id
    join restix.ticket_types t on t.id = l.ticket_type_id
   where i.id = new.inquiry_id
   for update of i;
  if not found then raise exception 'conversation not found' using errcode = '23503'; end if;

  if auth.uid() is not null and new.from_user <> auth.uid() then
    raise exception 'offers are made in your own name' using errcode = '42501';
  end if;
  if new.from_user not in (c.buyer_id, c.seller_id) then
    raise exception 'only the buyer and seller can make offers' using errcode = '42501';
  end if;
  if c.status not in ('pending', 'accepted') or c.listing_status <> 'active' then
    raise exception 'offer_closed: this conversation is closed' using errcode = '23514';
  end if;
  if c.agreed_price_paise is not null then
    raise exception 'offer_agreed: a price is already agreed' using errcode = '23514';
  end if;
  -- The ceiling is the price per ticket for the quantity asked for: the multi-ticket deal price when
  -- the request qualifies, so an offer can never cost more than just taking the deal.
  v_unit := c.asking_price_paise;
  if c.bulk_min_quantity is not null and c.bulk_price_paise is not null and c.quantity_requested >= c.bulk_min_quantity then
    v_unit := c.bulk_price_paise;
  end if;
  if new.amount_paise > v_unit then
    raise exception 'offer_above_asking: offers cannot be above the asking price' using errcode = '23514';
  end if;
  if c.transfer_policy = 'face_value_only' then
    v_cap := least(coalesce(c.face_value_paise, c.original_price_paise), coalesce(c.original_price_paise, c.face_value_paise));
    if v_cap is not null and new.amount_paise > v_cap then
      raise exception 'offer_above_face: this event only allows resale at face value' using errcode = '23514';
    end if;
  end if;
  if new.from_user = c.buyer_id and not c.price_negotiable
     and not exists (select 1 from restix.offers o where o.inquiry_id = new.inquiry_id and o.from_user = c.seller_id) then
    raise exception 'offer_fixed: this seller is not taking offers' using errcode = '23514';
  end if;

  new.status := 'open';
  new.decided_at := null;
  new.created_at := now();
  update restix.offers set status = 'superseded', decided_at = now()
   where inquiry_id = new.inquiry_id and status = 'open';
  return new;
end $$;
