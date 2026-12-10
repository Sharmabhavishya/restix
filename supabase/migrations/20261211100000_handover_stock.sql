-- A seller handover record says whether its tickets were taken off the listing (the app lowers the
-- quantity, or marks the listing sold, in the same transaction). Requests stay accepted after a
-- handover; tickets still promised are accepted requests minus those whose seller record says the
-- handover did not happen, went wrong, or already released its tickets. Only the seller record can
-- carry the flag.
alter table restix.transaction_confirmations
  add column stock_released boolean not null default false;

alter table restix.transaction_confirmations
  add constraint confirmations_stock_released_seller check (not stock_released or party = 'seller');
