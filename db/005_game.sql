create table app.schools (id text primary key, name text not null);
insert into app.schools (id, name) values
 ('unilag','University of Lagos (UNILAG)'),('ui','University of Ibadan (UI)'),('oau','Obafemi Awolowo University (OAU)'),
 ('unn','University of Nigeria, Nsukka (UNN)'),('abu','Ahmadu Bello University (ABU)'),('uniben','University of Benin (UNIBEN)'),
 ('unilorin','University of Ilorin (UNILORIN)'),('futa','Federal University of Technology, Akure (FUTA)'),('futo','Federal University of Technology, Owerri (FUTO)'),
 ('futminna','Federal University of Technology, Minna (FUTMINNA)'),('funaab','Federal University of Agriculture, Abeokuta (FUNAAB)'),('uniport','University of Port Harcourt (UNIPORT)'),
 ('uniuyo','University of Uyo (UNIUYO)'),('unical','University of Calabar (UNICAL)'),('unizik','Nnamdi Azikiwe University (UNIZIK)'),('unijos','University of Jos (UNIJOS)'),
 ('buk','Bayero University Kano (BUK)'),('unimaid','University of Maiduguri (UNIMAID)'),('uniabuja','University of Abuja (UNIABUJA)'),('lasu','Lagos State University (LASU)'),
 ('lasustech','Lagos State University of Science and Technology (LASUSTECH)'),('oou','Olabisi Onabanjo University (OOU)'),('eksu','Ekiti State University (EKSU)'),('aaua','Adekunle Ajasin University (AAUA)'),
 ('delsu','Delta State University (DELSU)'),('rsu','Rivers State University (RSU)'),('lautech','Ladoke Akintola University of Technology (LAUTECH)'),('kwasu','Kwara State University (KWASU)'),
 ('uniosun','Osun State University (UNIOSUN)'),('tasued','Tai Solarin University of Education (TASUED)'),('covenant','Covenant University'),('babcock','Babcock University'),
 ('pau','Pan-Atlantic University'),('bowen','Bowen University'),('redeemers','Redeemer''s University'),('afebabalola','Afe Babalola University (ABUAD)'),
 ('landmark','Landmark University'),('yabatech','Yaba College of Technology (YABATECH)'),('laspotech','Lagos State Polytechnic'),('fuoye','Federal University Oye-Ekiti (FUOYE)'),
 ('noun','National Open University (NOUN)'),('other','Another school');

create table app.squads (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (name ~ '^[A-Za-z0-9 ]{3,20}$'),
  code       text not null unique,
  created_at timestamptz not null default now()
);
create unique index squads_name on app.squads (lower(name));

-- Everyone who has played, signed in or not. A guest's row is moved onto their
-- account id when they confirm, so nothing they earned is lost.
create table app.players (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  guest           boolean not null default true,
  club_id         text not null default 'other' references app.clubs(id),
  school_id       text references app.schools(id),
  hall            text check (char_length(hall) <= 40),
  under_18        boolean,                       -- null until they tell us; treated as under 18
  show_name       boolean not null default true, -- on public tables
  xp              int not null default 0,
  rating          int not null default 1200,
  rated_games     int not null default 0,
  streak          int not null default 0,
  longest_streak  int not null default 0,
  last_day        date,
  freezes         int not null default 0,
  pinned_degree   text,
  squad_id        uuid references app.squads(id) on delete set null,
  squad_captain   boolean not null default false,
  squad_joined_at timestamptz,
  reminders       boolean not null default false,
  reminder_hour   int not null default 19 check (reminder_hour between 7 and 22),
  suspended_until timestamptz,
  suspended_why   text,
  created_at      timestamptz not null default now(),
  seen_at         timestamptz not null default now()
);
create index players_xp on app.players (xp desc) where not guest;
create index players_name on app.players (lower(name)) where not guest;
create index players_squad on app.players (squad_id) where squad_id is not null;

create table app.events (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  name       text not null check (char_length(name) between 3 and 60),
  blurb      text not null default '' check (char_length(blurb) <= 400),
  topic      text not null default 'mixed',
  slots      timestamptz[] not null,             -- kick-off times
  created_at timestamptz not null default now()
);

create table app.games (
  id           uuid primary key default gen_random_uuid(),
  code         text not null unique,
  kind         text not null check (kind in ('daily','solo','challenge','private','public','showdown')),
  topic        text not null default 'mixed',
  status       text not null default 'lobby' check (status in ('lobby','playing','finished','void')),
  host_id      uuid references app.players(id) on update cascade on delete set null,
  parent_id    uuid references app.games(id) on delete set null,
  event_id     uuid references app.events(id) on delete set null,
  day          date,
  slot         timestamptz,
  max_players  int not null default 100 check (max_players between 1 and 100),
  question_ids uuid[] not null default '{}',
  orders       text[] not null default '{}',     -- option order for each question, e.g. '2031'
  starts_at    timestamptz,
  opens_at     timestamptz[] not null default '{}',
  closes_at    timestamptz[] not null default '{}',
  void_reason  text,
  created_at   timestamptz not null default now(),
  finished_at  timestamptz
);
create index games_waiting on app.games (kind, slot, created_at) where status = 'lobby';
create index games_running on app.games (created_at) where status = 'playing' and kind in ('private','public','showdown');
create unique index games_one_daily on app.games (day) where kind = 'daily'; -- one shared game a day

create table app.game_players (
  game_id     uuid not null references app.games(id) on delete cascade,
  player_id   uuid not null references app.players(id) on update cascade on delete cascade,
  slug        text not null unique,              -- the public address of this result
  score       int not null default 0,
  correct     int not null default 0,
  total_ms    int not null default 0,
  run         int not null default 0,            -- right answers in a row
  last_right  int not null default -2,
  half_place  int,                               -- place after question 5
  place       int,
  field       int,                               -- how many finished
  rating_change int,
  joined_at   timestamptz not null default now(),
  seen_at     timestamptz not null default now(),
  left_at     timestamptz,
  removed     boolean not null default false,
  finished_at timestamptz,
  settled_at  timestamptz,                       -- rewards paid, once
  xp          int not null default 0,
  summary     jsonb,
  primary key (game_id, player_id)
);
create index game_players_mine on app.game_players (player_id, joined_at desc);
create index game_players_unpaid on app.game_players (player_id) where finished_at is not null and settled_at is null;

create table app.answers (
  game_id     uuid not null,
  player_id   uuid not null,
  n           int  not null,
  question_id uuid not null references app.questions(id),
  opened_at   timestamptz not null,
  answered_at timestamptz,
  pick        int,                               -- position in the stored options, 0 to 3
  correct     boolean not null default false,
  ms          int,
  points      int not null default 0,
  primary key (game_id, player_id, n),
  foreign key (game_id, player_id) references app.game_players (game_id, player_id) on update cascade on delete cascade
);
create index answers_seen on app.answers (player_id, opened_at desc);
create index answers_question on app.answers (question_id);

create table app.daily_sets (day date primary key, question_ids uuid[] not null);

create table app.player_days (
  player_id uuid not null references app.players(id) on update cascade on delete cascade,
  day date not null, games int not null default 0, xp int not null default 0, solo_xp int not null default 0,
  frozen boolean not null default false,
  primary key (player_id, day)
);
create index player_days_day on app.player_days (day);

create table app.leagues (id uuid primary key default gen_random_uuid(), week date not null, division int not null);
create index leagues_week on app.leagues (week, division);
create table app.player_weeks (
  player_id uuid not null references app.players(id) on update cascade on delete cascade,
  week date not null, games int not null default 0, xp int not null default 0, score bigint not null default 0,
  league_id uuid references app.leagues(id),
  primary key (player_id, week)
);
create index player_weeks_week on app.player_weeks (week, xp desc);
create index player_weeks_league on app.player_weeks (league_id);

create table app.degree_progress (
  player_id uuid not null references app.players(id) on update cascade on delete cascade,
  subject text not null, answered int not null default 0, correct int not null default 0, hard int not null default 0,
  level int not null default 0, awarded_at timestamptz,
  primary key (player_id, subject)
);
create table app.player_badges (
  player_id uuid not null references app.players(id) on update cascade on delete cascade,
  badge text not null, earned_at timestamptz not null default now(),
  primary key (player_id, badge)
);

create table app.follows (
  player_id uuid not null references app.players(id) on update cascade on delete cascade,
  rival_id  uuid not null references app.players(id) on update cascade on delete cascade,
  created_at timestamptz not null default now(),
  primary key (player_id, rival_id), check (player_id <> rival_id)
);
create index follows_rival on app.follows (rival_id);
create table app.blocks (
  player_id  uuid not null references app.players(id) on update cascade on delete cascade,
  blocked_id uuid not null references app.players(id) on update cascade on delete cascade,
  primary key (player_id, blocked_id), check (player_id <> blocked_id)
);
create table app.player_reports (
  id bigint generated always as identity primary key,
  player_id   uuid not null references app.players(id) on update cascade on delete cascade,
  reporter_id uuid references app.players(id) on update cascade on delete set null,
  reason text not null check (char_length(reason) <= 300),
  created_at timestamptz not null default now(), resolved_at timestamptz,
  unique (player_id, reporter_id)
);

create table app.notices (
  id bigint generated always as identity primary key,
  player_id uuid not null references app.players(id) on update cascade on delete cascade,
  text text not null, href text not null default '/home',
  created_at timestamptz not null default now(), read_at timestamptz
);
create index notices_mine on app.notices (player_id, id desc);
create table app.push_subscriptions (
  endpoint text primary key,
  player_id uuid not null references app.players(id) on update cascade on delete cascade,
  p256dh text not null, auth text not null, last_sent date
);
create index push_player on app.push_subscriptions (player_id);
create table app.shares (player_id uuid not null references app.players(id) on update cascade on delete cascade, kind text not null, created_at timestamptz not null default now());
create index shares_when on app.shares (created_at);
create table app.messages (
  id bigint generated always as identity primary key,
  player_id uuid references app.players(id) on update cascade on delete set null,
  kind text not null check (kind in ('feedback','ambassador','creator')),
  body text not null check (char_length(body) <= 1000), contact text check (char_length(contact) <= 120),
  device text check (char_length(device) <= 300), created_at timestamptz not null default now(), done_at timestamptz
);
alter table app.questions add column batch text; -- questions that share one source can be checked together
create index questions_batch on app.questions (batch) where status = 'draft';

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'app' loop
    execute format('alter table app.%I enable row level security', t);
  end loop;
end $$;
