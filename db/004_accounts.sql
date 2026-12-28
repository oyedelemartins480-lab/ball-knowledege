-- The waitlist becomes the list of accounts: the same row holds a name before
-- and after we open.
alter table app.waitlist rename to accounts;
alter index app.waitlist_username_key   rename to accounts_username_key;
alter index app.waitlist_email_key_key  rename to accounts_email_key_key;
alter index app.waitlist_referred_by    rename to accounts_referred_by;
alter index app.waitlist_club           rename to accounts_club;
alter table app.accounts
  add column guest_id     uuid,                            -- games played before signing up
  add column beta_invited boolean not null default false;  -- may play before we open

create table app.settings (key text primary key, value text not null);
insert into app.settings values ('open', 'no'), ('paused', 'no');

-- Every staff action is written here. Nothing in the app deletes from it.
create table app.staff_log (
  id         bigint generated always as identity primary key,
  action     text not null,
  target     text not null default '',
  note       text not null default '',
  created_at timestamptz not null default now()
);
alter table app.settings  enable row level security;
alter table app.staff_log enable row level security;
