-- The owner can open a whole deal (messages, offers, numbers, results) when something went wrong and it has to be
-- settled who said what. Every look is written to the audit log: action read_deal (src/server/owner.ts).
alter table restix.moderation_actions drop constraint if exists moderation_actions_action_check;
alter table restix.moderation_actions add constraint moderation_actions_action_check
  check (action in ('approve_listing', 'reject_listing', 'hide_listing', 'restore_listing',
                    'remove_listing', 'restrict_user', 'suspend_user', 'reinstate_user',
                    'resolve_report', 'dismiss_report', 'start_review',
                    'update_event', 'create_event', 'decide_appeal',
                    'grant_role', 'revoke_role',
                    'delete_event', 'export_users', 'delete_user',
                    'site_settings', 'edit_listing', 'delete_listing', 'close_deal', 'edit_user', 'read_deal'));
