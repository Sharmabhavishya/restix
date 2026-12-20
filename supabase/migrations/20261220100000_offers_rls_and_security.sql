-- Offers RLS & trigger hardening (20 Dec 2026).
--
-- 1. Restrict offers_update to accounts that pass restix.can_browse(), blocking suspended,
--    closed, and unverified accounts from withdrawing, declining, or accepting offers directly
--    via Postgres, and require restix.is_eligible() whenever status transitions to 'accepted'.
-- 2. Re-affirm offers_insert to enforce restix.is_eligible() and restix.is_inquiry_party(inquiry_id).
-- 3. Update guard_offer_update() so restricted accounts can still withdraw or decline open offers
--    while being blocked from accepting, and suspended/closed/unverified accounts are blocked.

drop policy if exists offers_insert on restix.offers;
create policy offers_insert on restix.offers for insert to authenticated
  with check (
    from_user = auth.uid()
    and status = 'open'
    and decided_at is null
    and restix.is_eligible()
    and restix.is_inquiry_party(inquiry_id)
  );

drop policy if exists offers_update on restix.offers;
create policy offers_update on restix.offers for update to authenticated
  using (restix.can_browse() and restix.is_inquiry_party(inquiry_id))
  with check (
    restix.can_browse()
    and restix.is_inquiry_party(inquiry_id)
    and (status <> 'accepted' or restix.is_eligible())
  );

create or replace function restix.guard_offer_update() returns trigger
language plpgsql security definer set search_path = restix, pg_temp as $$
declare
  c record;
begin
  if new.inquiry_id <> old.inquiry_id or new.from_user <> old.from_user
     or new.amount_paise <> old.amount_paise or new.created_at <> old.created_at then
    raise exception 'offers cannot be edited' using errcode = '42501';
  end if;
  if new.status = old.status then
    return new;
  end if;
  if old.status <> 'open' then
    raise exception 'offer_decided: this offer has already been answered' using errcode = '23514';
  end if;
  new.decided_at := now();
  -- Superseding happens inside prepare_offer, one trigger level down.
  if new.status = 'superseded' and pg_trigger_depth() > 1 then
    return new;
  end if;
  if auth.uid() is null then
    return new;
  end if;
  if not restix.can_browse() then
    raise exception 'this account cannot respond to offers' using errcode = '42501';
  end if;
  if new.status in ('accepted', 'declined') then
    if auth.uid() = old.from_user then
      raise exception 'you cannot answer your own offer' using errcode = '42501';
    end if;
    if new.status = 'accepted' and not restix.is_eligible() then
      raise exception 'restricted accounts cannot accept offers' using errcode = '42501';
    end if;
    select i.status, i.agreed_price_paise into c from restix.inquiries i where i.id = old.inquiry_id;
    if c.status not in ('pending', 'accepted') then
      raise exception 'offer_closed: this conversation is closed' using errcode = '23514';
    end if;
    if new.status = 'accepted' and c.agreed_price_paise is not null then
      raise exception 'offer_agreed: a price is already agreed' using errcode = '23514';
    end if;
    return new;
  end if;
  if new.status = 'withdrawn' and auth.uid() = old.from_user then
    return new;
  end if;
  raise exception 'that change is not allowed' using errcode = '42501';
end $$;
