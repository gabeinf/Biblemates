-- Lessons that do not repeat: eight more step types, up to 8 steps, a kind and a theme for each day, and a circle that has read every
-- study gets the next one early instead of the oldest again. How a month is written: docs/content.md.
--
-- An app from before this must never get a step it cannot play. It reads the table, and the table's policy now hides every row that
-- needs more than it can do (`min_app`, worked out here when the row is saved). Newer apps ask content_days() and say what they can play.

alter table public.content_daily
  add column if not exists kind text check (kind in ('Word', 'Meet God', 'Story', 'Wisdom', 'Prayer', 'Practice', 'Question')),
  add column if not exists theme text check (length(theme) between 1 and 24),
  -- 0: every app can play it. 1: it needs the steps of 2027. Set by the trigger, whatever is typed here.
  add column if not exists min_app int not null default 0;

-- ---------------------------------------------------------------- checks
-- A list of p_min to p_max texts, no two the same if p_distinct.
create or replace function public.content_texts_ok(v jsonb, p_min int, p_max int, p_len int, p_distinct boolean default true) returns boolean
language sql immutable set search_path = public, pg_temp as $$
  select case when jsonb_typeof(v) is distinct from 'array' then false else
    (select count(*) between p_min and p_max and coalesce(bool_and(content_text_ok(e, p_len)), false) and (not p_distinct or count(distinct e) = count(*))
       from jsonb_array_elements(v) e) end
$$;

-- As in 20270102130000_journal.sql, with the new steps.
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
  if jsonb_typeof(p -> 'steps') is distinct from 'array' or jsonb_array_length(p -> 'steps') not between 1 and 8 then raise exception 'script: 1 to 8 steps are needed'; end if;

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
        if s ? 'sayWhy' and (jsonb_typeof(s -> 'sayWhy') <> 'boolean' or s ? 'ok') then raise exception 'script step %: sayWhy is true or false, and not for a quiz', i; end if;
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
      when 'write' then
        if not content_text_ok(s -> 'key') then raise exception 'script step %: write needs a key', i; end if;
        if s ? 'starters' then
          if jsonb_typeof(s -> 'starters') <> 'array' then raise exception 'script step %: starters must be up to 3 texts', i; end if;
          if jsonb_array_length(s -> 'starters') > 3 or exists (select 1 from jsonb_array_elements(s -> 'starters') t where not content_text_ok(t, 60)) then
            raise exception 'script step %: starters must be up to 3 texts', i;
          end if;
        end if;
        if s ? 'fields' and not coalesce(s ->> 'fields' ~ '^[1-3]$', false) then raise exception 'script step %: fields must be 1 to 3', i; end if;
        if s ? 'kind' and not coalesce(s ->> 'kind' in ('gratitude', 'prayer', 'reflection', 'answer', 'journal'), false) then raise exception 'script step %: unknown kind', i; end if;
        if s ? 'ref' and not content_ref_ok(s ->> 'ref', true) then raise exception 'script step %: ref must be a verse like "PSA.23.1"', i; end if;
        if s ? 'private' and jsonb_typeof(s -> 'private') <> 'boolean' then raise exception 'script step %: private is true or false', i; end if;
      when 'story' then
        if not content_texts_ok(s -> 'pages', 2, 6, 240) then raise exception 'script step %: story needs 2 to 6 pages of at most 240 characters', i; end if;
      when 'letter' then
        if not content_texts_ok(s -> 'lines', 2, 8, 140) then raise exception 'script step %: letter needs 2 to 8 lines of at most 140 characters', i; end if;
      when 'still' then
        if not content_ref_ok(s ->> 'ref', true) or not coalesce(jsonb_typeof(s -> 'seconds') = 'number' and s ->> 'seconds' in ('30', '60', '120'), false) then
          raise exception 'script step %: still needs a ref, and seconds of 30, 60 or 120', i;
        end if;
      when 'order' then
        if not content_texts_ok(s -> 'items', 3, 5, 60) or not content_text_ok(s -> 'yes') then raise exception 'script step %: order needs 3 to 5 different items and yes', i; end if;
      when 'match' then
        if jsonb_typeof(s -> 'pairs') is distinct from 'array' or exists (select 1 from jsonb_array_elements(s -> 'pairs') e where not content_texts_ok(e, 2, 2, 32, false))
           or not content_texts_ok(jsonb_path_query_array(s, '$.pairs[*][0]'), 3, 4, 32) or not content_texts_ok(jsonb_path_query_array(s, '$.pairs[*][1]'), 3, 4, 32)
           or not content_text_ok(s -> 'yes') then
          raise exception 'script step %: match needs 3 or 4 pairs, nothing twice on a side, and yes', i;
        end if;
      when 'truth' then
        if jsonb_typeof(s -> 'ok') is distinct from 'boolean' or not content_ref_ok(s ->> 'ref', true) or not content_text_ok(s -> 'text') or not content_text_ok(s -> 'yes')
           or not content_text_ok(s -> 'no') or not content_text_ok(s -> 'why') then
          raise exception 'script step %: truth needs text, ok (true or false), yes, no, why and a ref', i;
        end if;
      when 'scale' then null;
      when 'do' then
        if not content_text_ok(s -> 'body') then raise exception 'script step %: do needs a body', i; end if;
        if s ? 'note' and not content_text_ok(s -> 'note') then raise exception 'script step %: do needs a note that is text, or none', i; end if;
      else raise exception 'script step %: unknown type', i;
    end case;
  end loop;
end $$;

-- What the app must be able to do to play all of a row: app 0 has six step types and 6 steps.
create or replace function public.content_min_app(p_scripts jsonb, p_goals jsonb) returns int
language sql immutable set search_path = public, pg_temp as $$
  select case when exists (
    select 1 from (
      select e -> 'steps' as steps from jsonb_array_elements(coalesce(p_scripts, '[]')) e
      union all
      select g.value -> 'session' -> 'steps' from jsonb_each(coalesce(p_goals, '{}')) g where g.value ? 'session'
    ) s
    where jsonb_array_length(s.steps) > 6
       or exists (select 1 from jsonb_array_elements(s.steps) t where t ->> 'type' not in ('cards', 'pick', 'multi', 'hold', 'fill', 'confirm'))
  ) then 1 else 0 end
$$;

-- As in 20261228120000_content_two_days.sql, and it sets min_app.
create or replace function public.check_content_daily() returns trigger
language plpgsql set search_path = public, pg_temp as $$
declare
  k text;
  v jsonb;
  extra text;
  i int := 0;
begin
  perform check_content_quests(new.quests, array['read', 'question', 'verse', 'gratitude'], 4, false);
  if new.passage is not null and not content_ref_ok(new.passage, false) then raise exception 'passage: a chapter like PSA.23 is needed'; end if;

  if new.scripts is not null then
    if jsonb_typeof(new.scripts) <> 'array' or jsonb_array_length(new.scripts) > 4 then raise exception 'scripts: a list of 0 to 4 sessions is needed'; end if;
    for v in select * from jsonb_array_elements(new.scripts) loop
      i := i + 1;
      perform check_content_session(v, 'scripts, session ' || i);
    end loop;
    select e ->> 'quest' into k from jsonb_array_elements(new.scripts) e group by 1 having count(*) > 1 limit 1;
    if found then raise exception 'scripts: one session for each quest, % has more', k; end if;
  end if;

  if new.goals is not null then
    if jsonb_typeof(new.goals) <> 'object' then raise exception 'goals: an object with pray and love is needed'; end if;
    for k, v in select * from jsonb_each(new.goals) loop
      if k not in ('pray', 'love') then raise exception 'goals: only pray and love can be set, not %', k; end if;
      if jsonb_typeof(v) <> 'object' then raise exception 'goals: % needs a title and a tag', k; end if;
      if not content_text_ok(v -> 'title', 36) then raise exception 'goals: % needs a title of 1 to 36 characters', k; end if;
      if not content_text_ok(v -> 'tag', 28) then raise exception 'goals: % needs a tag of 1 to 28 characters', k; end if;
      select o into extra from jsonb_object_keys(v) o where o not in ('title', 'tag', 'session') limit 1;
      if found then raise exception 'goals: % has title, tag and session, not %', k, extra; end if;
      -- a goal's session names no quest: any one passes that check
      if v ? 'session' then perform check_content_session((v -> 'session') || '{"quest": "read"}', 'goals, session of ' || k); end if;
    end loop;
  end if;
  new.min_app := content_min_app(new.scripts, new.goals);
  return new;
end $$;

update public.content_daily set min_app = content_min_app(scripts, goals) where min_app <> content_min_app(scripts, goals);

-- ---------------------------------------------------------------- who gets a row
drop policy if exists content_daily_read on public.content_daily;
create policy content_daily_read on public.content_daily for select to authenticated
  using (status = 'published' and min_app = 0 and day between current_date - 2 and current_date + 7);

-- The same days for an app that says what it can play. A row it cannot play is not sent: it plays its own for that day.
create or replace function public.content_days(p_app int)
returns table (day date, kind text, quests jsonb, passage text, scripts jsonb, goals jsonb)
language sql stable security definer set search_path = public, pg_temp as $$
  select c.day, c.kind, c.quests, c.passage, c.scripts, c.goals from content_daily c
   where c.status = 'published' and c.min_app <= p_app and c.day between current_date - 2 and current_date + 7
   order by c.day
$$;
revoke all on function public.content_days(int) from public, anon;
grant execute on function public.content_days(int) to authenticated;
revoke all on function public.content_texts_ok(jsonb, int, int, int, boolean), public.content_min_app(jsonb, jsonb), public.check_content_script(jsonb),
  public.check_content_daily() from public, anon, authenticated;

-- ---------------------------------------------------------------- circle studies
-- As in 20261228150000_content_all.sql, but it may be one whose day has not come: keep_circle_study decides that, and start_study,
-- the owner's pick, asks for one that is due.
create or replace function public.begin_circle_study(p_circle uuid, p_study uuid) returns public.circle_studies
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  cs circle_studies;
  latest date;
  last_day date;
begin
  if not exists (select 1 from studies s where s.id = p_study and s.status = 'published' and study_complete(s.id, s.total_days)) then raise exception 'This study is not ready yet'; end if;
  select max(season_day(user_id, pasture_now())) into latest from circle_members where circle_id = p_circle;
  select c.started_on + s.total_days - 1 into last_day
    from circle_studies c join studies s on s.id = c.study_id
   where c.circle_id = p_circle order by (c.started_on <= latest) desc, c.created_at desc limit 1;
  update circle_studies set status = 'completed' where circle_id = p_circle and status = 'active';
  -- clock_timestamp: whoever waited for the lock comes after whoever had it
  insert into circle_studies (circle_id, study_id, started_on, created_at)
  values (p_circle, p_study, case when last_day >= latest then latest + 1 else latest end, clock_timestamp()) returning * into cs;
  update circles set name = name where id = p_circle; -- what the other phones hear (20261227140000_circle_owner.sql)
  return cs;
end $$;

-- As in 20261228140000_studies_and_config.sql.
create or replace function public.start_study(p_study_id uuid) returns public.circle_studies
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  cid uuid := owned_circle(); -- locks the circle
  cs circle_studies;
begin
  select * into cs from circle_studies where circle_id = cid order by created_at desc limit 1;
  -- asked again after a lost answer
  if cs.study_id = p_study_id and cs.status = 'active' and cs.started_on >= season_day(auth.uid(), pasture_now()) then return cs; end if;
  if not exists (select 1 from studies s where s.id = p_study_id and study_open(s)) then raise exception 'This study is not ready yet'; end if;
  return begin_circle_study(cid, p_study_id);
end $$;

-- As in 20261228150000_content_all.sql, but before a circle reads anything twice it gets the next study that is planned.
create or replace function public.keep_circle_study() returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  cid uuid := my_circle_id();
  over date;
  pick uuid;
begin
  perform 1 from circles where id = cid for no key update;
  if cid is null or my_circle_id() is distinct from cid then return false; end if;
  select c.started_on + s.total_days into over
    from circle_studies c join studies s on s.id = c.study_id where c.circle_id = cid order by c.created_at desc limit 1;
  if (select min(season_day(user_id, pasture_now())) from circle_members where circle_id = cid) <= over then return false; end if;
  select s.id into pick
    from studies s
    left join (
      select r.study_id, max(r.started_on) as at
        from (select c.study_id, c.started_on, t.total_days, lead(c.started_on) over (order by c.created_at) as until
                from circle_studies c join studies t on t.id = c.study_id where c.circle_id = cid) r
       where r.until is null or r.until >= r.started_on + r.total_days
       group by r.study_id
    ) done on done.study_id = s.id
   where study_open(s) or (s.status = 'published' and done.at is null and study_complete(s.id, s.total_days))
   -- what is due and new, then what is still to come, then what was read longest ago
   order by done.at nulls first, not study_open(s), case when not study_open(s) then s.from_date end, s.position, s.title, s.id limit 1;
  if pick is null then return false; end if;
  perform begin_circle_study(cid, pick);
  return true;
end $$;
