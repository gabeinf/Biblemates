-- The quests of a day and of a week, planned ahead by the project owner in Supabase's table editor: docs/content.md.
-- Players only read, and only published rows for today and up to 7 days ahead. With nothing published, the evergreen sets in
-- apps/mobile/src/lib/content.ts apply. The weekly ones are repeated here, because the server counts and pays the week: a Jest
-- test keeps the two in step. What a quest gives is not content: 20261227120000_reward_amounts.sql.

create table if not exists public.content_daily (
  day date primary key,
  quests jsonb not null,
  passage text,
  script jsonb,
  status text not null default 'draft' check (status in ('draft', 'published'))
);
create table if not exists public.content_weekly (
  week date primary key check (extract(dow from week) = 0), -- the Sunday whose 6 PM begins it
  quests jsonb not null,
  status text not null default 'draft' check (status in ('draft', 'published'))
);

alter table public.content_daily enable row level security;
alter table public.content_weekly enable row level security;
-- No insert/update/delete policies on purpose, and no such grants either: only the owner writes, in the table editor.
revoke all on public.content_daily, public.content_weekly from public, anon, authenticated;
grant select on public.content_daily, public.content_weekly to authenticated;
-- The server's day is UTC. "Today" is a day behind it in the west, and a week that began last Sunday may be 8 days back.
drop policy if exists content_daily_read on public.content_daily;
create policy content_daily_read on public.content_daily for select to authenticated
  using (status = 'published' and day between current_date - 1 and current_date + 7);
drop policy if exists content_weekly_read on public.content_weekly;
create policy content_weekly_read on public.content_weekly for select to authenticated
  using (status = 'published' and week between current_date - 8 and current_date + 7);

-- ---------------------------------------------------------------- checks: a typo is refused when the row is saved
create or replace function public.content_text_ok(v jsonb, p_max int default 400) returns boolean
language sql immutable set search_path = public, pg_temp as $$
  select coalesce(jsonb_typeof(v) = 'string' and length(btrim(v #>> '{}')) between 1 and p_max, false)
$$;

-- "PSA.23" is a chapter, "PSA.23.1-2" verses of one. That the verses exist is checked on the phone, which has the text.
create or replace function public.content_ref_ok(p text, p_verses boolean) returns boolean
language sql stable set search_path = public, pg_temp as $$
  select coalesce(p ~ case when p_verses then '^[1-3]?[A-Z]{2,3}\.\d{1,3}\.\d{1,3}(-\d{1,3})?$' else '^[1-3]?[A-Z]{2,3}\.\d{1,3}$' end
    and exists (select 1 from bible_books where book_id = split_part(p, '.', 1)
                 and split_part(p, '.', 2)::int between 1 and chapters), false)
$$;

-- Quests: exactly p_n of the known kinds, each once, with a title that fits its card; weekly ones also a target of 1 to 7 days.
create or replace function public.check_content_quests(p jsonb, p_kinds text[], p_n int, p_weekly boolean) returns void
language plpgsql stable set search_path = public, pg_temp as $$
declare q jsonb;
begin
  if jsonb_typeof(p) is distinct from 'array' or jsonb_array_length(p) <> p_n then raise exception 'quests: a list of % is needed', p_n; end if;
  for q in select * from jsonb_array_elements(p) loop
    if jsonb_typeof(q) <> 'object' or not coalesce(q ->> 'kind' = any (p_kinds), false) then
      raise exception 'quests: kind must be one of %, not %', array_to_string(p_kinds, ', '), coalesce(q ->> 'kind', 'nothing');
    end if;
    if not content_text_ok(q -> 'title', 36) then raise exception 'quests: % needs a title of 1 to 36 characters', q ->> 'kind'; end if;
    if p_weekly and not coalesce(jsonb_typeof(q -> 'target') = 'number' and q ->> 'target' ~ '^[1-7]$', false) then
      raise exception 'quests: % needs a target of 1 to 7', q ->> 'kind';
    end if;
  end loop;
  if (select count(distinct e ->> 'kind') from jsonb_array_elements(p) e) <> p_n then raise exception 'quests: each kind once'; end if;
end $$;

-- A guided session, as validateScript in apps/mobile/src/lib/session-scripts.ts checks it.
create or replace function public.check_content_script(p jsonb) returns void
language plpgsql stable set search_path = public, pg_temp as $$
declare
  s jsonb;
  i int := 0;
  opts jsonb;
begin
  if jsonb_typeof(p) is distinct from 'object' then raise exception 'script: an object is needed'; end if;
  if not coalesce(p ->> 'quest' in ('read', 'question', 'verse', 'gratitude'), false) then raise exception 'script: quest must be read, question, verse or gratitude'; end if;
  if not coalesce(p ->> 'color' ~ '^#[0-9A-Fa-f]{6}$' and p ->> 'bg' ~ '^#[0-9A-Fa-f]{6}$', false) then raise exception 'script: color and bg must be #RRGGBB'; end if;
  if jsonb_typeof(p -> 'done') is distinct from 'array' or jsonb_array_length(p -> 'done') <> 2
     or not content_text_ok(p -> 'done' -> 0) or not content_text_ok(p -> 'done' -> 1) then raise exception 'script: done must be [headline, line]'; end if;
  if jsonb_typeof(p -> 'steps') is distinct from 'array' or jsonb_array_length(p -> 'steps') not between 1 and 6 then raise exception 'script: 1 to 6 steps are needed'; end if;

  for s in select * from jsonb_array_elements(p -> 'steps') loop
    i := i + 1;
    if jsonb_typeof(s) <> 'object' or not content_text_ok(s -> 'title') or not content_text_ok(s -> 'say') then raise exception 'script step %: title and say are needed', i; end if;
    if s ? 'sub' and not content_text_ok(s -> 'sub') then raise exception 'script step %: sub must be text', i; end if;
    if not coalesce(s ->> 'mood' in ('idle', 'happy', 'excited', 'celebrate', 'sad', 'sleepy', 'surprised', 'determined', 'proud', 'peek', 'jump', 'thinking', 'curious', 'encouraging'), false) then raise exception 'script step %: unknown mood', i; end if;
    opts := s -> 'opts';
    case coalesce(s ->> 'type', '')
      when 'cards' then
        if s -> 'cards' is distinct from '"passage"' then
          if jsonb_typeof(s -> 'cards') is distinct from 'array' or jsonb_array_length(s -> 'cards') = 0
             or exists (select 1 from jsonb_array_elements(s -> 'cards') c where not content_ref_ok(c #>> '{}', true)) then
            raise exception 'script step %: cards must be "passage" or verses like "PSA.23.1-2"', i;
          end if;
        end if;
      when 'pick' then
        if opts is distinct from '"lines"' and opts is distinct from '"friends"' then
          if jsonb_typeof(opts) is distinct from 'array' or jsonb_array_length(opts) < 2
             or exists (select 1 from jsonb_array_elements(opts) o where not content_text_ok(o)) then
            raise exception 'script step %: opts needs 2 or more texts', i;
          end if;
          if s ? 'ok' and not coalesce(s ->> 'ok' ~ '^\d$' and (s ->> 'ok')::int < jsonb_array_length(opts), false) then raise exception 'script step %: ok is outside the options', i; end if;
        elsif s ? 'ok' then raise exception 'script step %: this list cannot be a quiz', i;
        end if;
        if s ? 'ok' and not (content_text_ok(s -> 'yes') and content_text_ok(s -> 'no')) then raise exception 'script step %: a quiz needs yes and no', i; end if;
        if not s ? 'ok' and not content_text_ok(s -> 'key') then raise exception 'script step %: a pick needs a key', i; end if;
      when 'multi' then
        if not content_text_ok(s -> 'key') or jsonb_typeof(opts) is distinct from 'array'
           or exists (select 1 from jsonb_array_elements(opts) o where not content_text_ok(o))
           or not coalesce(s ->> 'n' ~ '^[1-9]$' and (s ->> 'n')::int <= jsonb_array_length(opts), false) then
          raise exception 'script step %: multi needs a key, options, and n of them to pick', i;
        end if;
      when 'hold' then
        if not content_text_ok(s -> 'label') then raise exception 'script step %: hold needs a label', i; end if;
      when 'fill' then
        if not content_ref_ok(s ->> 'ref', true) or jsonb_typeof(s -> 'blanks') is distinct from 'array' or jsonb_array_length(s -> 'blanks') = 0
           or jsonb_typeof(s -> 'bank') is distinct from 'array' or not (s -> 'bank') @> (s -> 'blanks')
           or exists (select 1 from jsonb_array_elements(s -> 'bank') b where not content_text_ok(b)) then
          raise exception 'script step %: fill needs a ref, blanks, and a bank that holds every blank', i;
        end if;
      when 'confirm' then
        if not content_text_ok(s -> 'body') and not content_ref_ok(s ->> 'ref', true) then raise exception 'script step %: confirm needs a body or a ref', i; end if;
      else raise exception 'script step %: unknown type', i;
    end case;
  end loop;
end $$;

create or replace function public.check_content_daily() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  perform check_content_quests(new.quests, array['read', 'question', 'verse', 'gratitude'], 4, false);
  if new.passage is not null and not content_ref_ok(new.passage, false) then raise exception 'passage: a chapter like PSA.23 is needed'; end if;
  if new.script is not null then perform check_content_script(new.script); end if;
  return new;
end $$;
create or replace function public.check_content_weekly() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  perform check_content_quests(new.quests, array['read-word', 'pray', 'circle-fire', 'gratitude', 'verse', 'question'], 3, true);
  return new;
end $$;
drop trigger if exists trg_check_content on public.content_daily;
create trigger trg_check_content before insert or update on public.content_daily for each row execute function public.check_content_daily();
drop trigger if exists trg_check_content on public.content_weekly;
create trigger trg_check_content before insert or update on public.content_weekly for each row execute function public.check_content_weekly();

-- ---------------------------------------------------------------- the week the server counts
-- The quests of a week: the published row, else the evergreen set. Before 2026-12-27 every week was the first one.
create or replace function public.weekly_quests(p_week date) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(
    (select quests from content_weekly where week = p_week and status = 'published'),
    ('[
      [{"kind": "read-word", "target": 5}, {"kind": "pray", "target": 3}, {"kind": "circle-fire", "target": 5}],
      [{"kind": "gratitude", "target": 4}, {"kind": "verse", "target": 3}, {"kind": "circle-fire", "target": 4}],
      [{"kind": "read-word", "target": 5}, {"kind": "question", "target": 4}, {"kind": "pray", "target": 5}],
      [{"kind": "verse", "target": 4}, {"kind": "pray", "target": 3}, {"kind": "circle-fire", "target": 5}]
    ]'::jsonb) -> (greatest(0, (p_week - date '2026-12-27') / 7) % 4))
$$;

-- As in 20261225130000_pasture_gifts.sql, plus the days with a verse, a question and gratitude; and Today's prayer counts as
-- praying, because without a circle there is no other.
create or replace function public.weekly_progress(p_user uuid, p_week date) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  with tz as (select home_tz(p_user) z),
  done as (
    select 'read-word' q, day, created_at at_ from reading_log where user_id = p_user and day >= p_week
    union all
    select case session_id when 'q1' then 'question' when 'q2' then 'verse' when 'q3' then 'gratitude'
                           when 'qc' then 'pray' when 'pray' then 'pray' else 'read-word' end, day, created_at
      from guided_session_completions
     where user_id = p_user and session_id in ('read', 'q0', 'q1', 'q2', 'q3', 'qc', 'pray') and day >= p_week
    union all
    select 'read-word', (completed_at at time zone z)::date, completed_at from day_completions, tz
     where user_id = p_user and completed_at >= p_week
    union all
    select 'pray', day, created_at from daily_goal_completions where user_id = p_user and goal_key = 'pray' and day >= p_week
    union all
    select 'pray', (created_at at time zone z)::date, created_at from encouragements, tz
     where from_user = p_user and kind = 'praying' and created_at >= p_week
    union all
    -- a prayer still counts after its author deletes the post: the day's gift stays
    select 'pray', split_part(ref, ':', 2)::date, created_at from pasture_gifts
     where user_id = p_user and ref like 'session:%:qc' and created_at >= p_week
    union all
    select 'circle-fire', day, lit_at from circle_fire_lights where user_id = p_user and day >= p_week
  )
  select jsonb_build_object(
    'read-word', count(distinct day) filter (where q = 'read-word'),
    'pray', count(distinct day) filter (where q = 'pray'),
    'circle-fire', count(distinct day) filter (where q = 'circle-fire'),
    'gratitude', count(distinct day) filter (where q = 'gratitude'),
    'verse', count(distinct day) filter (where q = 'verse'),
    'question', count(distinct day) filter (where q = 'question'))
  from done, tz where quest_week(day, at_, z) = p_week
$$;

-- As in 20261227120000_reward_amounts.sql, for the quests of each week. The fire needs a circle of two or more: anyone else has
-- the first of gratitude, a verse and a question that the week does not have already, with the same target. Its gift goes by the
-- fire's ref, so joining or leaving a circle in the week never pays both.
-- Returns this week's {week, n}: the days done of each kind. Errors: 'not allowed'.
create or replace function public.claim_weekly_quests() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  tz text;
  this_week date;
  w date;
  n jsonb;
  quests jsonb;
  goal record;
  solo text;
begin
  if uid is null then raise exception 'not allowed'; end if;
  tz := home_tz(uid);
  this_week := quest_week((now() at time zone tz)::date, now(), tz);
  foreach w in array array[this_week - 7, this_week] loop
    n := weekly_progress(uid, w);
    quests := weekly_quests(w);
    solo := null;
    if (select count(*) from circle_members where circle_id = my_circle_id()) < 2 then
      select k into solo from unnest(array['gratitude', 'verse', 'question']) with ordinality o(k, i)
       where not quests @> jsonb_build_array(jsonb_build_object('kind', k)) order by i limit 1;
    end if;
    for goal in select q ->> 'kind' as kind, (q ->> 'target')::int as target from jsonb_array_elements(quests) q loop
      if (n ->> goal.kind)::int >= goal.target
         or (goal.kind = 'circle-fire' and solo is not null and (n ->> solo)::int >= goal.target) then
        perform give_gift(uid, 'weekly', 'weekly:' || w || ':' || goal.kind,
          case goal.kind when 'read-word' then '{"rich": 1}'::jsonb else '{"mixed": 5}' end);
      end if;
    end loop;
  end loop;
  return jsonb_build_object('week', this_week, 'n', n);
end $$;

-- ---------------------------------------------------------------- crates
-- As in 20261227120000_reward_amounts.sql, but they open at 2, 3 and 4 quests: the most the server can hold every phone to. With a
-- Circle quest on the screen the phone asks for 2, 4 and 5 (as before, p_done is the phone's word).
create or replace function public.claim_quest_crate(p_day date, p_tier int, p_done int)
returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  need int;
begin
  if uid is null then raise exception 'not allowed'; end if;
  if p_tier = 0 then need := 2;
  elsif p_tier = 1 then need := 3;
  elsif p_tier = 2 then need := 4;
  else raise exception 'bad tier'; end if;
  if p_day is null or p_day < current_date - 7 or p_day > current_date + 1 then raise exception 'bad day'; end if;
  if coalesce(p_done, 0) < need then raise exception 'crate not ready'; end if;

  insert into quest_crate_claims (user_id, day, tier) values (uid, p_day, p_tier) on conflict do nothing;
  if not found then return 0; end if;
  return give_gift(uid, 'quest', 'crate:' || p_day || ':' || p_tier, '{"mixed": 1}')::int;
end $$;

revoke all on function public.content_text_ok(jsonb, int), public.content_ref_ok(text, boolean),
  public.check_content_quests(jsonb, text[], int, boolean), public.check_content_script(jsonb),
  public.check_content_daily(), public.check_content_weekly(), public.weekly_quests(date) from public, anon, authenticated;

-- ---------------------------------------------------------------- one example of each, as drafts: nobody sees them
insert into public.content_daily (day, quests, passage, script, status) values ('2027-01-04',
  '[{"kind": "read", "title": "Read Psalm 23"}, {"kind": "question", "title": "Answer one question"},
    {"kind": "verse", "title": "Memorize a verse"}, {"kind": "gratitude", "title": "Practice gratitude"}]',
  'PSA.23',
  '{"quest": "question", "color": "#6FA8DC", "bg": "#DCEBFA", "done": ["Question answered", "You are the sheep he went looking for."], "steps": [{"type": "pick", "ok": 1, "title": "A shepherd has 100 sheep and loses one. What does he do?", "sub": "From Luke 15.", "say": "I think I know this one, baa.", "mood": "curious", "opts": ["Forgets about it", "Leaves the 99 and goes to find it", "Waits for it to come back"], "yes": "Yes! He goes after the one.", "no": "Not quite. He goes looking."}, {"type": "cards", "title": "Why it matters", "say": "That is you. And me. Found.", "mood": "proud", "cards": ["LUK.15.5-6"]}]}', 'draft') on conflict do nothing;
insert into public.content_weekly (week, quests, status) values ('2027-01-03',
  '[{"kind": "read-word", "target": 5, "title": "Read the Word 5 days"}, {"kind": "pray", "target": 3, "title": "Pray 3 times"},
    {"kind": "circle-fire", "target": 5, "title": "Light the Circle fire 5 nights"}]', 'draft') on conflict do nothing;
