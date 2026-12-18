-- 1. One WhatsApp number, one account. A trigger, not a unique index: an index would fail to build if two accounts
--    already share a number, and it would stop the release. Every new or changed number is checked, by anyone.
-- 2. Closing an account keeps its data. profiles.closed_at marks it; the account is suspended, its tickets come down,
--    and the person can't sign in again. The data stays for the people who run ResTix (owner: reopen or erase).

create index if not exists profile_private_whatsapp on restix.profile_private (whatsapp_number) where whatsapp_number is not null;

create or replace function restix.guard_one_number() returns trigger
language plpgsql security definer set search_path = restix, pg_temp as $$
begin
  if new.whatsapp_number is not null
     and (tg_op = 'INSERT' or new.whatsapp_number is distinct from old.whatsapp_number)
     and exists (select 1 from restix.profile_private o where o.whatsapp_number = new.whatsapp_number and o.user_id <> new.user_id) then
    raise exception 'that number is on another account' using errcode = 'RX003';
  end if;
  return new;
end $$;
revoke all on function restix.guard_one_number() from public;
create trigger profile_private_one_number before insert or update of whatsapp_number on restix.profile_private
  for each row execute function restix.guard_one_number();

alter table restix.profiles add column closed_at timestamptz;

alter table restix.moderation_actions drop constraint if exists moderation_actions_action_check;
alter table restix.moderation_actions add constraint moderation_actions_action_check
  check (action in ('approve_listing', 'reject_listing', 'hide_listing', 'restore_listing',
                    'remove_listing', 'restrict_user', 'suspend_user', 'reinstate_user',
                    'resolve_report', 'dismiss_report', 'start_review',
                    'update_event', 'create_event', 'decide_appeal',
                    'grant_role', 'revoke_role',
                    'delete_event', 'export_users', 'delete_user',
                    'site_settings', 'edit_listing', 'delete_listing', 'close_deal', 'edit_user', 'read_deal',
                    'close_account', 'reopen_account'));

-- Moderators see when an account was closed through the same moderator-only function as the last sign-in.
drop function if exists restix.account_activity(uuid);
create function restix.account_activity(p_user uuid)
returns table (last_seen_at timestamptz, onboarded_at timestamptz, closed_at timestamptz)
language sql stable security definer set search_path = restix, pg_temp as $$
  select p.last_seen_at, p.onboarded_at, p.closed_at from restix.profiles p where p.id = p_user and restix.moderates(p.college_id);
$$;
revoke all on function restix.account_activity(uuid) from public;
grant execute on function restix.account_activity(uuid) to authenticated;
