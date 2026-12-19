-- Circle tab: tonight's fire, bleats, "I prayed" and cheers. Every write goes through a security-definer function that
-- checks the caller is signed in and a member of the circle, and is idempotent, so a double tap or an offline retry
-- never counts twice. There are no insert/update/delete policies on the new tables on purpose.
--
-- Days are the member's LOCAL day, sent by the client as p_day (a date). The server accepts today's UTC date plus or
-- minus one day, which covers every time zone, and resets a member's fire when their local day changes.
-- Praises are answered prayer requests (prayer_requests.answered_at); a cheer is a 'heart' encouragement on one.

-- A member can both pray for a request and cheer its answer: the once-per-prayer key now includes the kind.
drop index if exists public.encouragements_once_per_prayer;
create unique index if not exists encouragements_once_per_prayer_kind
  on public.encouragements (from_user, prayer_request_id, kind) where prayer_request_id is not null;

create table if not exists public.circle_fire_lights (
  user_id uuid not null references auth.users on delete cascade,
  circle_id uuid not null references public.circles on delete cascade,
  day date not null,
  lit_at timestamptz not null default now(),
  primary key (user_id, day)
);
create index if not exists circle_fire_lights_circle_day on public.circle_fire_lights (circle_id, day);

create table if not exists public.circle_bleats (
  from_user uuid not null references auth.users on delete cascade,
  to_user uuid not null references auth.users on delete cascade,
  circle_id uuid not null references public.circles on delete cascade,
  day date not null,
  created_at timestamptz not null default now(),
  primary key (from_user, to_user, day),
  check (from_user <> to_user)
);

alter table public.circle_fire_lights enable row level security;
alter table public.circle_bleats enable row level security;
drop policy if exists circle_fire_lights_read on public.circle_fire_lights;
create policy circle_fire_lights_read on public.circle_fire_lights for select using (public.is_circle_member(circle_id));
drop policy if exists circle_bleats_read on public.circle_bleats;
create policy circle_bleats_read on public.circle_bleats for select
  using (public.is_circle_member(circle_id) and (from_user = auth.uid() or to_user = auth.uid()));

-- Shared guard: who is calling, which circle, and is p_day plausible. Raises 'not allowed' / 'bad day'.
create or replace function public.circle_caller(p_day date) returns uuid
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not allowed'; end if;
  if p_day is null or p_day < current_date - 1 or p_day > current_date + 1 then raise exception 'bad day'; end if;
  return uid;
end $$;

-- Lights the caller's fire for their local day. Returns {lit, inserted, count}: inserted is false on a repeat.
create or replace function public.light_circle_fire(p_day date) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := public.circle_caller(p_day);
  cid uuid := public.my_circle_id();
  did boolean;
begin
  if cid is null then raise exception 'not allowed'; end if;
  insert into circle_fire_lights (user_id, circle_id, day) values (uid, cid, p_day) on conflict do nothing;
  did := found;
  return jsonb_build_object('lit', true, 'inserted', did,
    'count', (select count(*) from circle_fire_lights where circle_id = cid and day = p_day));
end $$;

-- Nudges a member who has not lit tonight's fire. One bleat per sender, target and day.
-- Errors: 'not allowed' (not in the same circle, or to yourself), 'already lit'. Returns {inserted}.
create or replace function public.bleat_circle_member(p_to uuid, p_day date) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := public.circle_caller(p_day);
  cid uuid := public.my_circle_id();
  did boolean;
begin
  if cid is null or p_to is null or p_to = uid
     or not exists (select 1 from circle_members where circle_id = cid and user_id = p_to) then
    raise exception 'not allowed';
  end if;
  if exists (select 1 from circle_fire_lights where user_id = p_to and day = p_day) then raise exception 'already lit'; end if;
  insert into circle_bleats (from_user, to_user, circle_id, day) values (uid, p_to, cid, p_day) on conflict do nothing;
  did := found;
  return jsonb_build_object('inserted', did);
end $$;

-- "I prayed" (kind 'praying') on someone else's request in my circle. Once per request, ever.
create or replace function public.pray_for_request(p_request uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  r prayer_requests;
  did boolean;
begin
  if uid is null then raise exception 'not allowed'; end if;
  select * into r from prayer_requests where id = p_request;
  if r.id is null or r.user_id = uid or not public.is_circle_member(r.circle_id) then raise exception 'not allowed'; end if;
  insert into encouragements (circle_id, from_user, to_user, kind, prayer_request_id)
  values (r.circle_id, uid, r.user_id, 'praying', r.id) on conflict do nothing;
  did := found;
  return jsonb_build_object('inserted', did,
    'count', (select count(*) from encouragements where prayer_request_id = r.id and kind = 'praying'));
end $$;

-- "Cheer" (kind 'heart') on someone else's ANSWERED request in my circle. Once per request, ever.
create or replace function public.cheer_praise(p_request uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  r prayer_requests;
  did boolean;
begin
  if uid is null then raise exception 'not allowed'; end if;
  select * into r from prayer_requests where id = p_request;
  if r.id is null or r.user_id = uid or r.answered_at is null or not public.is_circle_member(r.circle_id) then
    raise exception 'not allowed';
  end if;
  insert into encouragements (circle_id, from_user, to_user, kind, prayer_request_id)
  values (r.circle_id, uid, r.user_id, 'heart', r.id) on conflict do nothing;
  did := found;
  return jsonb_build_object('inserted', did,
    'count', (select count(*) from encouragements where prayer_request_id = r.id and kind = 'heart'));
end $$;

-- Everything the Circle tab shows, in one round trip. p_day is the caller's local day.
--   members:   first six by joined_at with the caller first; lit = lit fire on p_day; litAt for the caller's own time
--   streak:    "Day N together": consecutive days with at least one lit fire, ending today (or yesterday + 1 if
--              nobody has lit yet today). Minimum 1.
--   prayer:    newest open (not answered) request by someone else the caller has not prayed for, plus how many such
--   praise:    newest answered request by someone else, with its cheer count and whether the caller cheered it
create or replace function public.circle_tonight(p_day date) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  uid uuid := public.circle_caller(p_day);
  cid uuid := public.my_circle_id();
  run int := 0;
  d date;
  today_lit boolean;
begin
  if cid is null then raise exception 'not allowed'; end if;
  select exists (select 1 from circle_fire_lights where circle_id = cid and day = p_day) into today_lit;
  d := case when today_lit then p_day else p_day - 1 end;
  while exists (select 1 from circle_fire_lights where circle_id = cid and day = d) loop
    run := run + 1; d := d - 1;
  end loop;
  return jsonb_build_object(
    'circleId', cid,
    'memberCount', (select count(*) from circle_members where circle_id = cid),
    'streak', case when today_lit then run else run + 1 end,
    'members', coalesce((
      select jsonb_agg(m order by m.ord) from (
        select cm.user_id as "userId", p.display_name as "displayName", cm.joined_at as "joinedAt",
               (l.user_id is not null) as lit, l.lit_at as "litAt",
               row_number() over (order by (cm.user_id <> uid), cm.joined_at, cm.user_id) as ord
        from circle_members cm
        left join profiles p on p.id = cm.user_id
        left join circle_fire_lights l on l.user_id = cm.user_id and l.day = p_day
        where cm.circle_id = cid
        order by ord limit 6
      ) m), '[]'::jsonb),
    'prayer', (
      select jsonb_build_object('id', r.id, 'body', r.body, 'userId', r.user_id, 'authorName', p.display_name,
        'prayedCount', (select count(*) from encouragements e where e.prayer_request_id = r.id and e.kind = 'praying'),
        'prayerUserIds', coalesce((select jsonb_agg(e.from_user order by e.created_at) from encouragements e
                                   where e.prayer_request_id = r.id and e.kind = 'praying'), '[]'::jsonb),
        'newCount', (select count(*) from prayer_requests r2
                     where r2.circle_id = cid and r2.user_id <> uid and r2.answered_at is null and not exists (
                       select 1 from encouragements e2 where e2.prayer_request_id = r2.id and e2.from_user = uid and e2.kind = 'praying')))
      from prayer_requests r left join profiles p on p.id = r.user_id
      where r.circle_id = cid and r.user_id <> uid and r.answered_at is null and not exists (
        select 1 from encouragements e where e.prayer_request_id = r.id and e.from_user = uid and e.kind = 'praying')
      order by r.created_at desc limit 1),
    'praise', (
      select jsonb_build_object('id', r.id, 'body', r.body, 'userId', r.user_id, 'authorName', p.display_name,
        'cheerCount', (select count(*) from encouragements e where e.prayer_request_id = r.id and e.kind = 'heart'),
        'cheered', exists (select 1 from encouragements e where e.prayer_request_id = r.id and e.kind = 'heart' and e.from_user = uid))
      from prayer_requests r left join profiles p on p.id = r.user_id
      where r.circle_id = cid and r.user_id <> uid and r.answered_at is not null
      order by r.answered_at desc limit 1)
  );
end $$;

revoke all on function public.circle_caller(date) from public, anon, authenticated;
revoke all on function public.light_circle_fire(date) from public, anon;
revoke all on function public.bleat_circle_member(uuid, date) from public, anon;
revoke all on function public.pray_for_request(uuid) from public, anon;
revoke all on function public.cheer_praise(uuid) from public, anon;
revoke all on function public.circle_tonight(date) from public, anon;
grant execute on function public.light_circle_fire(date) to authenticated;
grant execute on function public.bleat_circle_member(uuid, date) to authenticated;
grant execute on function public.pray_for_request(uuid) to authenticated;
grant execute on function public.cheer_praise(uuid) to authenticated;
grant execute on function public.circle_tonight(date) to authenticated;

-- Realtime: the Circle tab refreshes when a member lights the fire or prays. (RLS applies to realtime, so only
-- circle members see the changes.)
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'circle_fire_lights') then
      alter publication supabase_realtime add table public.circle_fire_lights;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'encouragements') then
      alter publication supabase_realtime add table public.encouragements;
    end if;
  end if;
end $$;
