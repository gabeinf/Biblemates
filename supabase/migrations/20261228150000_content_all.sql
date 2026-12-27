-- Seasons, circle studies and reading plans are planned like the quests (20261227130000_content_schedule.sql): a row is a draft or
-- published, a mistake is refused when it is saved, and a player gets only what is published and due: docs/content.md.
-- What is live now stays live: every row that exists is published. A new one is a draft.

-- ---------------------------------------------------------------- seasons
alter table public.seasons
  add column if not exists status text not null default 'published' check (status in ('draft', 'published')),
  -- How the road is drawn: qc.roads in apps/mobile/src/theme/quests.ts.
  add column if not exists look text not null default 'night' check (look in ('night', 'meadow'));
alter table public.seasons alter column status set default 'draft';

-- Everything the app has a picture and a name for (a Jest test holds the list to it). With a colon: to wear.
create or replace function public.season_art() returns text[]
language sql immutable set search_path = public, pg_temp as $$
  select array['coins', 'mixed', 'good', 'rich', 'tree', 'flowers', 'hay', 'scarecrow', 'birdbath', 'lantern', 'lamp', 'bench',
    'starlantern', 'manger', 'neck:bandana', 'neck:bow', 'neck:scarf', 'neck:bell', 'neck:wreath', 'glasses:round', 'glasses:sun',
    'glasses:heart', 'hat:beanie', 'hat:straw', 'hat:party', 'hat:headcloth', 'hat:flowers', 'hat:crown', 'hat:star']
$$;

create or replace function public.check_season_gift(p jsonb, p_where text) returns void
language plpgsql immutable set search_path = public, pg_temp as $$
declare
  k text;
begin
  if jsonb_typeof(p) is distinct from 'object' or (select count(*) from jsonb_object_keys(p)) <> 1 then
    raise exception '%: one thing is needed, like {"coins": 20} or {"wear": "neck:scarf"}', p_where using errcode = '23514';
  end if;
  k := (select * from jsonb_object_keys(p));
  if not coalesce(case when k = 'wear' then p ->> k like '%:%' and p ->> k = any (season_art()) else k not like '%:%' and k = any (season_art()) end, false) then
    raise exception '%: the app has no picture of %. It has: %', p_where, case when k = 'wear' then coalesce(p ->> k, 'nothing') else k end,
      array_to_string(season_art(), ', ') using errcode = '23514';
  end if;
  if k <> 'wear' and not coalesce(jsonb_typeof(p -> k) = 'number' and p ->> k ~ '^[1-9]\d{0,3}$', false) then
    raise exception '%: % needs a number from 1 to 9999', p_where, k using errcode = '23514';
  end if;
end $$;

create or replace function public.check_season() returns trigger
language plpgsql set search_path = public, pg_temp as $$
declare
  v jsonb;
  i int := 0;
  last numeric := 0;
begin
  if tg_op = 'UPDATE' and new.status = 'draft' and exists (select 1 from season_walks where season_id = old.id) then
    raise exception 'status: players are on this road already, it stays published' using errcode = '23514';
  end if;
  if not content_text_ok(to_jsonb(new.title), 36) then raise exception 'title: 1 to 36 characters are needed' using errcode = '23514'; end if;
  if jsonb_typeof(new.rewards) is distinct from 'array' or jsonb_array_length(new.rewards) <> new.stops then
    raise exception 'rewards: a list of % is needed, one for each stop', new.stops using errcode = '23514';
  end if;
  if new.ends - new.starts < make_interval(days => new.stops) then
    raise exception 'stops: a player walks one a day, so % stops need % days', new.stops, new.stops using errcode = '23514';
  end if;
  for v in select * from jsonb_array_elements(new.rewards) loop
    i := i + 1;
    perform check_season_gift(v, 'rewards, stop ' || i);
  end loop;
  if jsonb_typeof(new.levels) is distinct from 'array' then raise exception 'levels: a list is needed' using errcode = '23514'; end if;
  i := 0;
  for v in select * from jsonb_array_elements(new.levels) loop
    i := i + 1;
    if not coalesce(jsonb_typeof(v -> 'need') = 'number' and v ->> 'need' ~ '^[1-9]\d{0,8}$', false) or (v ->> 'need')::numeric < last then
      raise exception 'levels, goal %: need must be a whole number, and not less than the goal before it', i using errcode = '23514';
    end if;
    last := (v ->> 'need')::numeric;
    perform check_season_gift(v -> 'gift', 'levels, goal ' || i);
  end loop;
  return new;
end $$;
drop trigger if exists trg_check_content on public.seasons;
create trigger trg_check_content before insert or update on public.seasons for each row execute function public.check_season();

-- Published after its start: the days since then count, without anybody running season_catch_up by hand.
create or replace function public.season_published() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform season_catch_up(new.id);
  return null;
end $$;
drop trigger if exists trg_season_published on public.seasons;
create trigger trg_season_published after insert or update of status on public.seasons
  for each row when (new.status = 'published') execute function public.season_published();

-- As in 20261225150000_seasons.sql, for a published season.
create or replace function public.season_step(p_user uuid, p_day date) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  s seasons;
begin
  select * into s from seasons where status = 'published' and starts <= pasture_now() and ends > pasture_now();
  if not found or p_day is null or p_day < season_first_day(s.starts) then return; end if;
  insert into season_walks as w (season_id, user_id, days) values (s.id, p_user, array[p_day])
  on conflict (season_id, user_id) do update set days = w.days || p_day
    where p_day <> all (w.days) and cardinality(w.days) < s.stops;
  if not found then return; end if;
  insert into season_totals as t (season_id, walked) values (s.id, 1)
  on conflict (season_id) do update set walked = t.walked + 1;
end $$;

-- As in 20261225150000_seasons.sql. Something to wear that the player has already is 100 coins instead: no stop is empty.
create or replace function public.season_give(p_user uuid, p_ref text, p_gift jsonb) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_gift ? 'wear' then
    insert into sheep_clothes (user_id, kind, id, source)
    values (p_user, split_part(p_gift ->> 'wear', ':', 1), split_part(p_gift ->> 'wear', ':', 2), 'reward')
    on conflict do nothing;
    if found then return; end if;
    p_gift := '{"coins": 100}';
  end if;
  perform give_gift(p_user, 'season', p_ref, p_gift);
end $$;

-- As in 20261225150000_seasons.sql, for a published season, and with `next`: the one that begins within 7 days, or null. The phone
-- keeps it, so its road is there at the first moment without a connection.
create or replace function public.season_open() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  s seasons;
  w season_walks;
  reached int;
  owed int[];
  n int;
  upcoming jsonb;
begin
  if uid is null then raise exception 'not allowed'; end if;
  for w in select * from season_walks where user_id = uid order by season_id for update loop
    select * into s from seasons where id = w.season_id;
    select count(*) into reached from jsonb_array_elements(s.levels) l
     where (l ->> 'need')::int <= (select walked from season_totals where season_id = s.id);
    for n in w.levels + 1 .. reached loop
      perform season_give(uid, 'season:' || s.id || ':goal:' || n, s.levels -> (n - 1) -> 'gift');
    end loop;
    owed := '{}';
    if s.ends <= pasture_now() then
      owed := array(select i from generate_series(1, cardinality(w.days)) i where i <> all (w.got));
      foreach n in array owed loop
        perform season_give(uid, 'season:' || s.id || ':' || n, s.rewards -> (n - 1));
      end loop;
    end if;
    if reached > w.levels or owed <> '{}' then
      update season_walks set levels = greatest(levels, reached), got = got || owed where season_id = s.id and user_id = uid;
    end if;
  end loop;

  select to_jsonb(x) into upcoming from seasons x
   where status = 'published' and starts > pasture_now() and starts <= pasture_now() + interval '7 days' order by starts limit 1;
  select * into s from seasons where status = 'published' and starts <= pasture_now() and ends > pasture_now();
  if not found then return jsonb_build_object('season', null, 'days', 0, 'got', '[]'::jsonb, 'total', 0, 'next', upcoming); end if;
  select * into w from season_walks where season_id = s.id and user_id = uid;
  return jsonb_build_object('season', to_jsonb(s), 'days', coalesce(cardinality(w.days), 0),
    'got', to_jsonb(coalesce(w.got, '{}')),
    'total', coalesce((select walked from season_totals where season_id = s.id), 0), 'next', upcoming);
end $$;

-- ---------------------------------------------------------------- circle studies
alter table public.studies
  add column if not exists status text not null default 'published' check (status in ('draft', 'published')),
  -- The lowest comes first: a new circle begins with it, and it is the next one when nobody picks.
  add column if not exists position int not null default 100,
  -- Not before this day (UTC). Empty: at once.
  add column if not exists from_date date;
alter table public.studies alter column status set default 'draft';
update public.studies set position = case slug when 'faith-over-fear' then 1 when 'abide' then 2 when 'rest' then 3 end
 where slug in ('faith-over-fear', 'abide', 'rest') and position = 100;

create or replace function public.study_complete(p_study uuid, p_days int) returns boolean
language sql stable set search_path = public, pg_temp as $$
  select coalesce(array_agg(day_number order by day_number) = array(select generate_series(1, p_days)), false) from study_days where study_id = p_study
$$;
-- May a circle begin it?
create or replace function public.study_open(s public.studies) returns boolean
language sql stable set search_path = public, pg_temp as $$
  select s.status = 'published' and coalesce(s.from_date <= current_date, true) and study_complete(s.id, s.total_days)
$$;

create or replace function public.check_study() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if not content_text_ok(to_jsonb(new.title), 36) then raise exception 'title: 1 to 36 characters are needed'; end if;
  if length(new.description) > 120 then raise exception 'description: 120 characters at most'; end if;
  if new.status = 'published' then
    if btrim(new.description) = '' then raise exception 'description: it is needed to publish'; end if;
    if not study_complete(new.id, new.total_days) then
      raise exception 'status: this study is not complete. Save it as a draft, add its days 1 to % to study_days, then publish it', new.total_days;
    end if;
  end if;
  if tg_op = 'UPDATE' and old.status = 'published' and (new.status = 'draft' or new.from_date > current_date)
     and not exists (select 1 from studies s where s.id <> new.id and study_open(s)) then
    raise exception 'status: this is the only study there is. Publish another one first, or new circles have nothing to read';
  end if;
  return new;
end $$;
drop trigger if exists trg_check_content on public.studies;
create trigger trg_check_content before insert or update on public.studies for each row execute function public.check_study();

-- One day's reading, of a study or a plan: verses only together, and in order. That they exist is not known here.
create or replace function public.check_content_reading(p_book text, p_chapter int, p_from int, p_to int) returns void
language plpgsql stable set search_path = public, pg_temp as $$
begin
  if not content_ref_ok(p_book || '.' || p_chapter, false) then raise exception 'book_id and chapter: a chapter like PSA and 23 is needed'; end if;
  if (p_from is null) <> (p_to is null) or not coalesce(p_from between 1 and p_to and p_to <= 176, true) then
    raise exception 'verse_start and verse_end: both or neither, the first one first';
  end if;
end $$;

create or replace function public.check_study_day() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if new.day_number < 1 then raise exception 'day_number: the first day is 1'; end if;
  if not content_text_ok(to_jsonb(new.title), 60) then raise exception 'title: 1 to 60 characters are needed'; end if;
  if not content_text_ok(to_jsonb(new.question), 200) then raise exception 'question: 1 to 200 characters are needed'; end if;
  if new.read_minutes not between 1 and 60 then raise exception 'read_minutes: 1 to 60'; end if;
  perform check_content_reading(new.book_id, new.chapter, new.verse_start, new.verse_end);
  return new;
end $$;
drop trigger if exists trg_check_content on public.study_days;
create trigger trg_check_content before insert or update on public.study_days for each row execute function public.check_study_day();

create or replace function public.keep_study_complete() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if exists (select 1 from studies s where s.id in (old.study_id, new.study_id) and s.status = 'published' and not study_complete(s.id, s.total_days)) then
    raise exception 'day_number: this study is published, and would miss a day or have one too many. Make it a draft first';
  end if;
  return null;
end $$;
drop trigger if exists trg_keep_complete on public.study_days;
create trigger trg_keep_complete after insert or delete or update of study_id, day_number on public.study_days
  for each row execute function public.keep_study_complete();

-- Published and due, or on in a circle of mine (circle_studies shows a player no other): taking a study back leaves whoever reads it alone.
drop policy if exists bm_studies_read on public.studies;
create policy bm_studies_read on public.studies for select to authenticated
  using ((status = 'published' and coalesce(from_date <= current_date, true)) or exists (select 1 from public.circle_studies c where c.study_id = studies.id));
drop policy if exists bm_study_days_read on public.study_days;
create policy bm_study_days_read on public.study_days for select to authenticated
  using (exists (select 1 from public.studies s where s.id = study_id));

-- As in 20261228140000_studies_and_config.sql, for a study that is published, due and complete.
create or replace function public.begin_circle_study(p_circle uuid, p_study uuid) returns public.circle_studies
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  cs circle_studies;
  latest date;
  last_day date;
begin
  if not exists (select 1 from studies s where s.id = p_study and study_open(s)) then raise exception 'This study is not ready yet'; end if;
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

-- As in 20261228140000_studies_and_config.sql: only what is open, the lowest position first.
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
   where study_open(s)
   order by done.at nulls first, s.position, s.title, s.id limit 1;
  if pick is null then return false; end if;
  perform begin_circle_study(cid, pick);
  return true;
end $$;

-- As in 20261112000000_v1_core.sql and 20261227140000_circle_owner.sql: a new circle begins with the first study that is open.
create or replace function public.create_circle(circle_name text)
returns public.circles language plpgsql security definer set search_path = public as $$
declare
  c circles;
  default_study uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if exists (select 1 from circle_members where user_id = auth.uid()) then
    raise exception 'You are already in a circle';
  end if;
  insert into circles (name, created_by) values (circle_name, auth.uid()) returning * into c;
  insert into circle_members (circle_id, user_id, role) values (c.id, auth.uid(), 'owner');
  select s.id into default_study from studies s where study_open(s) order by s.position, s.title, s.id limit 1;
  if default_study is not null then
    insert into circle_studies (circle_id, study_id) values (c.id, default_study);
  end if;
  return c;
end $$;
create or replace function public.apply_onboarding(uid uuid, d jsonb, display text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c circles;
  default_study uuid;
  k text := upper(trim(d ->> 'inviteCode'));
  -- Only a small JSON object is kept as the look (profiles_sheep_look_size allows under 1 KB); the app parses it defensively.
  look jsonb := case
    when jsonb_typeof(d -> 'look') = 'object' and pg_column_size(d -> 'look') < 1024 then d -> 'look'
  end;
begin
  update public.profiles set
    display_name = coalesce(display, display_name),
    sheep_look = coalesce(look, sheep_look),
    intent = coalesce(d ->> 'intent', intent),
    referral_source = coalesce(d #>> '{source,id}', referral_source),
    referral_other = coalesce(d #>> '{source,other}', referral_other)
  where id = uid;

  if d ->> 'path' = 'join' then
    select * into c from circles where invite_code = k for no key update;
    if c.id is null and not exists (select 1 from old_invite_codes where code = k) then raise exception 'No circle found for that code'; end if;
    if c.open and not circle_full(c.id) then insert into circle_members (circle_id, user_id) values (c.id, uid); end if;
  elsif d ->> 'path' = 'create' then
    insert into circles (name, created_by, goal_days_per_week, stakes_kind, stakes_label)
    values (
      left(coalesce(nullif(trim(d ->> 'circleName'), ''), coalesce(display, 'My') || '''s circle'), 24),
      uid,
      case when d ->> 'daysPerWeek' ~ '^[1-7]$' then (d ->> 'daysPerWeek')::smallint end,
      d #>> '{stakes,kind}',
      d #>> '{stakes,label}'
    ) returning * into c;
    insert into circle_members (circle_id, user_id, role) values (c.id, uid, 'owner');
    select s.id into default_study from studies s where study_open(s) order by s.position, s.title, s.id limit 1;
    if default_study is not null then
      insert into circle_studies (circle_id, study_id) values (c.id, default_study);
    end if;
  end if;

  -- The lesson was done before the account existed; its reward is given once, whichever way the player goes on.
  if d ->> 'path' in ('solo', 'join', 'create') then perform public.grant_onboarding_seeds(uid); end if;
end $$;

-- ---------------------------------------------------------------- reading plans
-- The source of the plans. The four that the app came with stay in it, as the copy for a phone that has heard of no other.
create table if not exists public.reading_plans (
  id text primary key check (id ~ '^[a-z0-9-]{1,60}$'),
  title text not null,
  -- It also gives the card its colors.
  icon text not null default 'book' check (icon in ('spark', 'book', 'pray', 'heart')),
  -- Minutes of reading a day, as the card says.
  minutes int not null default 5 check (minutes between 1 and 60),
  blurb text not null,
  position int not null default 100,
  status text not null default 'draft' check (status in ('draft', 'published'))
);
insert into public.reading_plans (id, title, icon, minutes, blurb, position, status) values
  ('psalms-30', 'Psalms in 30 days', 'spark', 3, 'One psalm a day. About three minutes, no rush.', 1, 'published'),
  ('luke-24', 'Gospel of Luke', 'book', 5, 'The whole story of Jesus, a chapter a day.', 2, 'published'),
  ('proverbs-7', 'Proverbs for a week', 'pray', 4, 'A week of wisdom for ordinary days.', 3, 'published'),
  ('sermon-5', 'Sermon on the Mount', 'heart', 6, 'Five days with the heart of what Jesus taught.', 4, 'published')
on conflict do nothing;

alter table public.reading_plan_days add column if not exists verse_start int, add column if not exists verse_end int;
update public.reading_plan_days d set verse_start = v.a, verse_end = v.b
  from (values (1, 1, 26), (2, 27, 48), (3, 1, 18), (4, 19, 34), (5, 1, 29)) v(day, a, b) where d.plan_id = 'sermon-5' and d.day_number = v.day;
alter table public.reading_plan_days drop constraint if exists reading_plan_days_plan_id_fkey;
alter table public.reading_plan_days add constraint reading_plan_days_plan_id_fkey foreign key (plan_id) references public.reading_plans on delete cascade;

create or replace function public.reading_plan_complete(p_plan text) returns boolean
language sql stable set search_path = public, pg_temp as $$
  select coalesce(min(day_number) = 1 and max(day_number) = count(*), false) from reading_plan_days where plan_id = p_plan
$$;

create or replace function public.check_reading_plan() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if tg_op = 'UPDATE' and new.id <> old.id then raise exception 'id: it stays. Rename the title instead'; end if;
  if not content_text_ok(to_jsonb(new.title), 20) then raise exception 'title: 1 to 20 characters are needed'; end if;
  if not content_text_ok(to_jsonb(new.blurb), 80) then raise exception 'blurb: 1 to 80 characters are needed'; end if;
  if new.status = 'published' and not reading_plan_complete(new.id) then
    raise exception 'status: this plan is not complete. Save it as a draft, add its days to reading_plan_days, 1, 2, 3 without a gap, then publish it';
  end if;
  return new;
end $$;
drop trigger if exists trg_check_content on public.reading_plans;
create trigger trg_check_content before insert or update on public.reading_plans for each row execute function public.check_reading_plan();

-- What a player has finished is a list of day numbers: once anybody has begun a plan, its days stay as they are.
create or replace function public.check_reading_plan_day() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if exists (select 1 from reading_plan_progress where plan_id in (old.plan_id, new.plan_id)) then
    raise exception 'Somebody has begun this plan: its title can change, its days cannot. Make a new plan instead';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  perform check_content_reading(new.book_id, new.chapter, new.verse_start, new.verse_end);
  return new;
end $$;
drop trigger if exists trg_check_content on public.reading_plan_days;
create trigger trg_check_content before insert or update or delete on public.reading_plan_days for each row execute function public.check_reading_plan_day();

create or replace function public.keep_reading_plan_complete() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if exists (select 1 from reading_plans p where p.id in (old.plan_id, new.plan_id) and p.status = 'published' and not reading_plan_complete(p.id)) then
    raise exception 'day_number: this plan is published, and its days would have a gap. Make it a draft first';
  end if;
  return null;
end $$;
drop trigger if exists trg_keep_complete on public.reading_plan_days;
create trigger trg_keep_complete after insert or update or delete on public.reading_plan_days for each row execute function public.keep_reading_plan_complete();

-- Behind start_reading_plan and complete_reading: a plan that was never published cannot be begun. One that was taken back can, by a
-- phone that has not heard of it yet.
create or replace function public.check_plan_begun() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from reading_plans where id = new.plan_id and status = 'published')
     and not exists (select 1 from reading_plan_progress where plan_id = new.plan_id) then raise exception 'bad plan'; end if;
  return new;
end $$;
drop trigger if exists trg_plan_begun on public.reading_plan_progress;
create trigger trg_plan_begun before insert on public.reading_plan_progress for each row execute function public.check_plan_begun();

-- Players read what is published, and a plan they have begun also after it was taken back. Only the owner writes, in the table editor.
alter table public.reading_plans enable row level security;
revoke all on public.reading_plans, public.reading_plan_days from public, anon, authenticated;
grant select on public.reading_plans, public.reading_plan_days to authenticated;
drop policy if exists reading_plans_read on public.reading_plans;
create policy reading_plans_read on public.reading_plans for select to authenticated
  using (status = 'published' or exists (select 1 from public.reading_plan_progress p where p.plan_id = reading_plans.id and p.user_id = auth.uid()));
drop policy if exists reading_plan_days_read on public.reading_plan_days;
create policy reading_plan_days_read on public.reading_plan_days for select to authenticated
  using (exists (select 1 from public.reading_plans p where p.id = plan_id));

revoke all on function public.season_art(), public.check_season_gift(jsonb, text), public.check_season(), public.season_published(),
  public.study_complete(uuid, int), public.study_open(public.studies), public.check_study(), public.check_study_day(),
  public.keep_study_complete(), public.check_content_reading(text, int, int, int), public.reading_plan_complete(text),
  public.check_reading_plan(), public.check_reading_plan_day(), public.keep_reading_plan_complete(), public.check_plan_begun()
  from public, anon, authenticated;
