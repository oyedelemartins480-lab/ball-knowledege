-- Everything lives in its own schema. Supabase only exposes "public" over its
-- web API, so nothing here can be read from a browser.
create schema if not exists app;

create table app.clubs (
  id         text primary key,
  name       text not null,
  sort_order int  not null
);
insert into app.clubs (id, name, sort_order) values
  ('arsenal','Arsenal',1), ('chelsea','Chelsea',2), ('man-united','Man United',3),
  ('liverpool','Liverpool',4), ('real-madrid','Real Madrid',5),
  ('barcelona','Barcelona',6), ('man-city','Man City',7), ('other','Other club',8);

create table app.waitlist (
  id              uuid primary key default gen_random_uuid(),
  email           text not null,
  email_key       text not null unique,      -- normalised, so tobi+1@gmail.com is tobi@gmail.com
  username        text not null check (username ~ '^[A-Za-z0-9]{3,12}$'),
  club_id         text not null references app.clubs(id),
  other_club      text check (char_length(other_club) <= 40),
  referred_by     uuid references app.waitlist(id) on delete set null,
  source          text check (char_length(source) <= 40),
  created_at      timestamptz not null default now(),
  hold_expires_at timestamptz not null default now() + interval '48 hours',
  confirmed_at    timestamptz,               -- null until they tap the email link
  beta_requested  boolean not null default false,
  wants_launch    boolean not null default true,
  wants_cup       boolean not null default true,
  wants_friends   boolean not null default true
);
-- "Tobi" and "tobi" are the same name.
create unique index waitlist_username_key on app.waitlist (lower(username));
create index waitlist_referred_by on app.waitlist (referred_by) where confirmed_at is not null;
create index waitlist_club on app.waitlist (club_id) where confirmed_at is not null;

-- Emails are written here in the same transaction as the change that caused
-- them, then sent by a worker. A crash can delay an email, never lose it.
create table app.outbox (
  id              bigint generated always as identity primary key,
  entry_id        uuid references app.waitlist(id) on delete cascade,
  to_email        text,                      -- cleared once sent
  template        text not null,
  payload         jsonb not null default '{}',
  dedupe_key      text unique,               -- the same email is never queued twice
  priority        int  not null default 5,   -- 1 first
  attempts        int  not null default 0,
  next_attempt_at timestamptz not null default now(),
  sent_at         timestamptz,
  failed_at       timestamptz,
  last_error      text,
  created_at      timestamptz not null default now()
);
create index outbox_ready on app.outbox (priority, id) where sent_at is null and failed_at is null;
create index outbox_sent on app.outbox (sent_at) where sent_at is not null;

create table app.rate_limits (
  key          text not null,
  window_start timestamptz not null,
  hits         int not null default 1,
  primary key (key, window_start)
);

alter table app.clubs       enable row level security;
alter table app.waitlist    enable row level security;
alter table app.outbox      enable row level security;
alter table app.rate_limits enable row level security;
