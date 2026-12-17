-- The three-question quiz on the landing page draws from its own pool, so a
-- question shown there is never reused in a real game.
alter table app.questions
  add column purpose text not null default 'game' check (purpose in ('game','signup')),
  add column fact    text check (char_length(fact) <= 160); -- shown after the answer
create index questions_signup on app.questions (difficulty) where status = 'live' and purpose = 'signup';
