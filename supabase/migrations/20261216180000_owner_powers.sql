-- The person who runs ResTix (admin_roles.platform) can act on everyone; nobody in the app can act on them.
--
-- 1. A college admin could remove or replace the role of a platform admin who happens to be at the same
--    college. Platform rows can now only be changed with the database owner's rights.
-- 2. One more kind of audit entry: an account deleted by the platform admin.

create or replace function restix.guard_platform_role() returns trigger
language plpgsql security definer set search_path = restix, pg_temp as $$
begin
  if old.platform and auth.uid() is not null and exists (select 1 from restix.profiles p where p.id = old.user_id) then
    raise exception 'a platform admin can only be changed from the command line' using errcode = '42501';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
revoke all on function restix.guard_platform_role() from public;
create trigger admin_roles_guard_platform before update or delete on restix.admin_roles
  for each row execute function restix.guard_platform_role();

-- The same for their account status.
create or replace function restix.guard_platform_status() returns trigger
language plpgsql security definer set search_path = restix, pg_temp as $$
begin
  if auth.uid() is not null and new.status is distinct from old.status
     and exists (select 1 from restix.admin_roles r where r.user_id = old.id and r.platform) then
    raise exception 'a platform admin cannot be restricted' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function restix.guard_platform_status() from public;
create trigger profiles_guard_platform before update on restix.profiles
  for each row execute function restix.guard_platform_status();

alter table restix.moderation_actions drop constraint if exists moderation_actions_action_check;
alter table restix.moderation_actions add constraint moderation_actions_action_check
  check (action in ('approve_listing', 'reject_listing', 'hide_listing', 'restore_listing',
                    'remove_listing', 'restrict_user', 'suspend_user', 'reinstate_user',
                    'resolve_report', 'dismiss_report', 'start_review',
                    'update_event', 'create_event', 'decide_appeal',
                    'grant_role', 'revoke_role',
                    'delete_event', 'export_users', 'delete_user'));

-- 3. When someone last signed in and whether they finished joining. Students can't read either column of other
--    people, so moderators ask this function, which answers only for accounts they may moderate.
create or replace function restix.account_activity(p_user uuid)
returns table (last_seen_at timestamptz, onboarded_at timestamptz)
language sql stable security definer set search_path = restix, pg_temp as $$
  select p.last_seen_at, p.onboarded_at from restix.profiles p where p.id = p_user and restix.moderates(p.college_id);
$$;
revoke all on function restix.account_activity(uuid) from public;
grant execute on function restix.account_activity(uuid) to authenticated;
