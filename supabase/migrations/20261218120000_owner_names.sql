-- A name the owner set by hand stays: sign-in normally copies the Google name again, but not over this one.
-- Not granted to any signed-in role; only the server (asSystem) reads or writes it.
alter table restix.profiles add column if not exists name_by_owner boolean not null default false;
