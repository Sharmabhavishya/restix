-- Site controls for the person who runs ResTix: pause parts of the site, put a message on every page, and five
-- more kinds of audit entry for what they can do to tickets, deals and accounts (src/server/owner.ts).

create table restix.site_settings (
  id            boolean primary key default true check (id),   -- one row, ever
  selling_on    boolean not null default true,
  requests_on   boolean not null default true,
  joining_on    boolean not null default true,
  emails_on     boolean not null default true,
  notice        text check (char_length(notice) between 1 and 200),
  updated_at    timestamptz not null default now(),
  updated_by    uuid references restix.profiles(id) on delete set null
);
insert into restix.site_settings default values;
-- No policies and no grants: only the server reads or writes it.
alter table restix.site_settings enable row level security;
revoke all on table restix.site_settings from public;

-- The pauses hold in the database too, so no path around the app's own checks exists. The server itself
-- (auth.uid() is null) and the platform admin are not stopped.
create or replace function restix.guard_paused() returns trigger
language plpgsql security definer set search_path = restix, pg_temp as $$
declare s restix.site_settings;
begin
  if auth.uid() is null or restix.is_platform() then return new; end if;
  select * into s from restix.site_settings;
  if tg_table_name = 'ticket_listings' then
    if not s.selling_on and new.status in ('active', 'pending_review')
       and (tg_op = 'INSERT' or old.status not in ('active', 'pending_review'))
       -- approving and restoring are moderators' work, not selling
       and new.seller_id = auth.uid() then
      raise exception 'selling is paused' using errcode = 'RX001';
    end if;
  elsif not s.requests_on then
    raise exception 'requests are paused' using errcode = 'RX002';
  end if;
  return new;
end $$;
revoke all on function restix.guard_paused() from public;
create trigger listings_guard_paused before insert or update of status on restix.ticket_listings
  for each row execute function restix.guard_paused();
create trigger inquiries_guard_paused before insert on restix.inquiries
  for each row execute function restix.guard_paused();

alter table restix.moderation_actions drop constraint if exists moderation_actions_action_check;
alter table restix.moderation_actions add constraint moderation_actions_action_check
  check (action in ('approve_listing', 'reject_listing', 'hide_listing', 'restore_listing',
                    'remove_listing', 'restrict_user', 'suspend_user', 'reinstate_user',
                    'resolve_report', 'dismiss_report', 'start_review',
                    'update_event', 'create_event', 'decide_appeal',
                    'grant_role', 'revoke_role',
                    'delete_event', 'export_users', 'delete_user',
                    'site_settings', 'edit_listing', 'delete_listing', 'close_deal', 'edit_user'));
