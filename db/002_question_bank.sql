-- The question bank. Answers stay on the server: never in Git, never in the
-- browser, and never sent to a phone before the reveal.
create table app.questions (
  id             uuid primary key default gen_random_uuid(),
  text           text not null check (char_length(text) between 10 and 240),
  options        text[] not null check (array_length(options, 1) = 4),
  correct_option int  not null check (correct_option between 1 and 4),
  category       text not null check (category in
    ('premier-league','champions-league','europe','africa','world-cup','legends','transfers','naija-culture')),
  club_id        text references app.clubs(id),
  difficulty     int  not null check (difficulty between 1 and 3),
  source_url     text not null check (source_url ~ '^https?://'),
  time_sensitive boolean not null default false,
  review_by      date,
  status         text not null default 'draft' check (status in ('draft','live','pulled')),
  reviewed_by    text,
  reviewed_at    timestamptz,
  times_shown    int not null default 0,
  times_correct  int not null default 0,
  created_at     timestamptz not null default now(),
  -- The database itself refuses to publish a question nobody has checked.
  constraint live_needs_a_reviewer check (status <> 'live' or (reviewed_by is not null and reviewed_at is not null)),
  constraint time_sensitive_needs_a_date check (not time_sensitive or review_by is not null)
);
create unique index questions_no_duplicates on app.questions (md5(lower(regexp_replace(text, '[^a-zA-Z0-9]+', '', 'g'))));
create index questions_pick on app.questions (category, difficulty) where status = 'live';

create table app.question_reports (
  id          bigint generated always as identity primary key,
  question_id uuid not null references app.questions(id) on delete cascade,
  reporter    text not null,
  reason      text not null check (char_length(reason) <= 300),
  resolved_at timestamptz,
  created_at  timestamptz not null default now(),
  unique (question_id, reporter)
);

-- Three open reports pull a question until someone checks it.
create function app.pull_reported_question() returns trigger language plpgsql set search_path = '' as $$
begin
  perform 1 from app.questions where id = new.question_id for update;
  if (select count(*) from app.question_reports where question_id = new.question_id and resolved_at is null) >= 3 then
    update app.questions set status = 'pulled' where id = new.question_id and status = 'live';
  end if;
  return null;
end $$;
create trigger pull_after_reports after insert on app.question_reports
  for each row execute function app.pull_reported_question();

alter table app.questions        enable row level security;
alter table app.question_reports enable row level security;
