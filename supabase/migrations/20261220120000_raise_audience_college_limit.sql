-- Raise event_suggestions.audience_college_ids cap from 60 to 250 so students can pick
-- "all colleges except a few" now that ResTix supports 94+ verified Indian campuses.
do $$
declare
  c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'restix.event_suggestions'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%audience_college_ids%'
  loop
    execute format('alter table restix.event_suggestions drop constraint %I', c.conname);
  end loop;
end $$;

alter table restix.event_suggestions
  add constraint event_suggestions_audience_college_ids_check
  check (cardinality(audience_college_ids) <= 250);
