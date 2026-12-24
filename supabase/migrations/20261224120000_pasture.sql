-- Pasture game (packages/pasture). One saved farm per player, moved only by the functions below.
-- Two functions: pasture_open() reads the farm and the server clock, pasture_commit() saves it.
-- The server owns what is worth cheating for: the clock (farm days turn at 6 AM in the home time zone, never early, never
-- skipped) and coins (every coin that moves is an event, priced again here from pasture_prices).
-- shortcut: where crops and pieces stand is the client's word (`state`), so a modified client can fill its own bag, up to the
-- farm's size. Nobody else sees or competes with a farm. Upgrade to per-tile rules here before farms become shared.

create table if not exists public.pasture_prices (
  kind text not null check (kind in ('crop', 'piece', 'tool', 'mat', 'one')),
  k text not null,
  price int check (price > 0),
  sell int check (sell > 0),
  chapter smallint not null default 1,
  primary key (kind, k)
);
alter table public.pasture_prices enable row level security;
drop policy if exists pasture_prices_read on public.pasture_prices;
create policy pasture_prices_read on public.pasture_prices for select to authenticated using (true);
-- Generated from packages/pasture/src/prices.js; a Jest test (pasture-prices.test.ts) keeps them in sync.
insert into public.pasture_prices (kind, k, price, sell, chapter) values
  ('crop', 'wheat', 10, 14, 1),
  ('crop', 'carrot', 20, 30, 1),
  ('crop', 'flax', 30, 46, 1),
  ('crop', 'cucumber', 50, 24, 1),
  ('crop', 'melon', 80, 117, 2),
  ('crop', 'grapes', 120, 35, 3),
  ('crop', 'pomegranate', 280, 42, 4),
  ('crop', 'fig', 290, 28, 4),
  ('crop', 'barley', 16, 26, 1),
  ('crop', 'radish', 14, 23, 1),
  ('crop', 'lettuce', 26, 41, 1),
  ('crop', 'onion', 36, 57, 2),
  ('crop', 'garlic', 40, 62, 2),
  ('crop', 'beans', 55, 27, 2),
  ('crop', 'cabbage', 70, 106, 2),
  ('crop', 'lily', 60, 92, 3),
  ('crop', 'strawberry', 90, 34, 3),
  ('crop', 'apricot', 220, 26, 3),
  ('crop', 'lentils', 18, 28, 1),
  ('crop', 'mint', 24, 12, 1),
  ('crop', 'tomato', 45, 25, 2),
  ('crop', 'pepper', 60, 29, 2),
  ('crop', 'corn', 60, 35, 2),
  ('crop', 'sunflower', 55, 87, 2),
  ('crop', 'blueberry', 130, 44, 3),
  ('crop', 'millet', 15, 25, 1),
  ('crop', 'beet', 22, 33, 1),
  ('crop', 'potato', 32, 48, 1),
  ('crop', 'eggplant', 55, 28, 2),
  ('crop', 'pumpkin', 95, 141, 2),
  ('crop', 'saffron', 90, 118, 3),
  ('crop', 'cranberry', 120, 40, 3),
  ('crop', 'olive', 230, 27, 3),
  ('crop', 'turnip', 18, 28, 1),
  ('crop', 'spinach', 22, 33, 1),
  ('crop', 'leek', 34, 55, 1),
  ('crop', 'coriander', 28, 13, 2),
  ('crop', 'parsnip', 45, 68, 2),
  ('crop', 'peas', 50, 25, 2),
  ('crop', 'kale', 60, 29, 2),
  ('crop', 'snowdrop', 80, 121, 3),
  ('crop', 'citron', 300, 29, 4),
  ('crop', 'mixed', null, null, 1),
  ('crop', 'egg', null, 15, 99),
  ('piece', 'path', 60, null, 1),
  ('piece', 'fence', 120, null, 1),
  ('piece', 'plank', 60, null, 1),
  ('piece', 'brick', 140, null, 1),
  ('piece', 'wall', 200, null, 1),
  ('piece', 'hedge', 320, null, 1),
  ('piece', 'gate', 90, null, 1),
  ('piece', 'flowers', 30, null, 1),
  ('piece', 'scarecrow', 220, null, 1),
  ('piece', 'bed', 55, null, 1),
  ('piece', 'hay', 40, null, 1),
  ('piece', 'shade', 160, null, 1),
  ('piece', 'birdbath', 240, null, 1),
  ('piece', 'lantern', 90, null, 1),
  ('piece', 'bench', 140, null, 1),
  ('piece', 'lamp', 180, null, 1),
  ('piece', 'picnic', 320, null, 1),
  ('piece', 'arbor', 900, null, 1),
  ('piece', 'pool', 1500, null, 1),
  ('piece', 'spring', 3500, null, 1),
  ('tool', 'can1', 300, null, 1),
  ('tool', 'can2', 1800, null, 1),
  ('tool', 'can3', 6000, null, 1),
  ('tool', 'sharp', 150, null, 1),
  ('tool', 'wide', 900, null, 1),
  ('tool', 'spout', 1200, null, 1),
  ('mat', 'wood', 60, null, 1),
  ('mat', 'stone', 80, null, 1),
  ('one', 'bread', 40, null, 1),
  ('one', 'hen', 250, null, 1),
  ('one', 'coop', 1200, null, 1)
on conflict (kind, k) do update set price = excluded.price, sell = excluded.sell, chapter = excluded.chapter;

create table if not exists public.pasture_farms (
  user_id uuid primary key references auth.users on delete cascade,
  state jsonb,
  rev int not null default 0,
  coins int not null default 20 check (coins >= 0),
  earned int not null default 0 check (earned >= 0),
  chapter smallint not null default 1 check (chapter between 1 and 5),
  day int not null default 1 check (day >= 1),
  farm_day int not null,
  tz text not null,
  tz_changed_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.pasture_farms enable row level security;
drop policy if exists pasture_farms_read_own on public.pasture_farms;
create policy pasture_farms_read_own on public.pasture_farms for select using (user_id = auth.uid());
-- No insert/update/delete policies on purpose: only the functions below write.

-- The one clock. A function so the pgTAP tests can move it.
create or replace function public.pasture_now() returns timestamptz language sql stable as $$ select now() $$;

-- Days since 1970-01-01, turning at 6 AM in the zone.
create or replace function public.pasture_day(p_tz text) returns int
language sql stable set search_path = public, pg_temp as $$
  select ((pasture_now() at time zone p_tz) - interval '6 hours')::date - date '1970-01-01'
$$;

-- What the app gets from both functions.
create or replace function public.pasture_view(f public.pasture_farms, p_ok boolean) returns jsonb
language sql stable set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'ok', p_ok, 'rev', f.rev, 'state', case when p_ok and f.rev > 0 then null else f.state end, 'tz', f.tz,
    'now', floor(extract(epoch from pasture_now()) * 1000)::bigint,
    'offset', extract(epoch from (pasture_now() at time zone f.tz) - (pasture_now() at time zone 'UTC'))::int,
    'goals', least(3, (select count(*) from daily_goal_completions g
                        where g.user_id = f.user_id and g.day = date '1970-01-01' + pasture_day(f.tz)))::int)
$$;

-- Reads the farm, making it on the first visit. p_tz is the phone's IANA zone: it sets the home zone once, and later can move
-- it at most every 7 days, and never back before a day that was already played.
-- Errors: 'not allowed', 'bad tz'.
create or replace function public.pasture_open(p_tz text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  f pasture_farms;
begin
  if uid is null then raise exception 'not allowed'; end if;
  begin
    perform now() at time zone p_tz;
  exception when others then raise exception 'bad tz';
  end;
  if p_tz is null then raise exception 'bad tz'; end if;

  insert into pasture_farms (user_id, tz, farm_day) values (uid, p_tz, pasture_day(p_tz)) on conflict do nothing;
  select * into f from pasture_farms where user_id = uid for update;
  if f.tz <> p_tz and (f.tz_changed_at is null or f.tz_changed_at < pasture_now() - interval '7 days')
     and pasture_day(p_tz) >= f.farm_day then
    update pasture_farms set tz = p_tz, tz_changed_at = pasture_now() where user_id = uid returning * into f;
  end if;
  return pasture_view(f, false) || '{"ok": true}';
end $$;

-- Saves the farm. p_events is every coin that moved since rev, oldest first: {t, d, c, k?, n?, i?, box?}.
-- A stale rev (another device saved first) changes nothing and returns ok = false with the current farm.
-- Errors: 'not allowed', 'no farm', 'bad state', 'bad day', 'bad event', 'bad price', 'bad coins', 'bad chapter'.
create or replace function public.pasture_commit(p_rev int, p_state jsonb, p_events jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  f pasture_farms;
  e jsonb;
  t text;
  c int;
  n int;
  m int;
  p pasture_prices;
  bal int;
  won int;
  cans int;
  old jsonb;
  new_day int;
  new_fd int;
  new_ch int;
  seen text[] := '{}';
  id text;
  stock jsonb;
  item text;
  goals int[] := array[80, 900, 6000, 20000];      -- A.E.goal
  sizes int[] := array[30, 45, 70, 100, 130];      -- A.E.ordBase
begin
  if uid is null then raise exception 'not allowed'; end if;
  select * into f from pasture_farms where user_id = uid for update;
  if not found then raise exception 'no farm'; end if;
  if f.rev <> p_rev then return pasture_view(f, false); end if;
  if jsonb_typeof(p_state) is distinct from 'object' or pg_column_size(p_state) > 262144
     or jsonb_typeof(coalesce(p_events, '[]')) <> 'array' or jsonb_array_length(coalesce(p_events, '[]')) > 300 then
    raise exception 'bad state';
  end if;
  new_day := (p_state->>'day')::int;
  new_fd := (p_state->>'fd')::int;
  new_ch := (p_state->>'ch')::int;
  old := coalesce(f.state, '{}');

  -- Time: the farm may only move forward, one day for each real dawn, and never past today.
  if new_fd is null or new_day is null or new_fd < f.farm_day or new_fd > pasture_day(f.tz)
     or new_day - f.day <> new_fd - f.farm_day then
    raise exception 'bad day';
  end if;

  bal := f.coins;
  won := f.earned;
  cans := coalesce((old->>'can')::int, 0);
  for e in select * from jsonb_array_elements(coalesce(p_events, '[]')) loop
    t := e->>'t';
    c := (e->>'c')::int;
    n := coalesce((e->>'n')::int, 1);
    if t is null or c is null or c <= 0 or n < 1 or n > 999 then raise exception 'bad event'; end if;

    if t = 'sale' then
      -- Barnaby's haul: at most what was in the box (or already on his way) at the last save, at market price. One a save.
      if 'sale' = any (seen) then raise exception 'bad event'; end if;
      seen := seen || 'sale'::text;
      stock := coalesce(old->'box', '{}');
      m := 0;
      for item, id in select * from jsonb_each_text(e->'box') loop
        select * into p from pasture_prices where kind = 'crop' and pasture_prices.k = item;
        if p.sell is null or id::int < 1
           or id::int > coalesce((stock->>item)::int, 0) + coalesce((old->'report'->'box'->>item)::int, 0) then
          raise exception 'bad event';
        end if;
        m := m + id::int * p.sell;
      end loop;
      if m <> c or (new_fd = f.farm_day and jsonb_typeof(old->'report') is distinct from 'object') then
        raise exception 'bad price';
      end if;
      bal := bal + c;
      won := won + c;

    elsif t = 'order' then
      -- Hattie: three a farm day, each once, half over market price. Size grows with the chapter.
      id := (e->>'d') || ':' || (e->>'i');
      if (e->>'d')::int not between f.day and new_day or (e->>'i')::int not between 0 and 2
         or id = any (seen) or old->'orders' ? id then
        raise exception 'bad event';
      end if;
      seen := seen || id;
      select * into p from pasture_prices where kind = 'crop' and pasture_prices.k = e->>'k';
      if p.sell is null or c <> round(p.sell * n * 1.5)
         or n not in (select greatest(1, round(s::numeric / p.sell)) from unnest(sizes[f.chapter:new_ch]) s) then
        raise exception 'bad price';
      end if;
      bal := bal + c;
      won := won + c;

    else
      if t = 'seed' then
        select * into p from pasture_prices where kind = 'crop' and pasture_prices.k = e->>'k';
        if n > 24 or p.chapter > new_ch then raise exception 'bad event'; end if;
      elsif t = 'tool' then
        if e->>'k' = 'can' then cans := cans + 1; end if;
        select * into p from pasture_prices
         where kind = 'tool' and pasture_prices.k = case when e->>'k' = 'can' then 'can' || cans else e->>'k' end;
      elsif t = 'piece' or t = 'mat' then
        select * into p from pasture_prices where kind = t and pasture_prices.k = e->>'k';
      elsif t in ('bread', 'hen', 'coop') then
        select * into p from pasture_prices where kind = 'one' and pasture_prices.k = t;
      else
        raise exception 'bad event';
      end if;
      if t <> 'seed' then n := 1; end if;
      if p.price is null or c <> p.price * n then raise exception 'bad price'; end if;
      bal := bal - c;
      if bal < 0 then raise exception 'bad coins'; end if;
    end if;
  end loop;

  if bal is distinct from (p_state->>'coins')::int or won is distinct from (p_state->>'earned')::int then
    raise exception 'bad coins';
  end if;
  if new_ch is null or new_ch < f.chapter or new_ch > 1 + (select count(*) from unnest(goals) g where g <= won) then
    raise exception 'bad chapter';
  end if;

  update pasture_farms
     set state = p_state, rev = rev + 1, coins = bal, earned = won, chapter = new_ch, day = new_day, farm_day = new_fd,
         updated_at = pasture_now()
   where user_id = uid returning * into f;
  return pasture_view(f, true);
end $$;

revoke all on function public.pasture_now() from public, anon;
revoke all on function public.pasture_day(text) from public, anon;
revoke all on function public.pasture_view(public.pasture_farms, boolean) from public, anon, authenticated;
revoke all on function public.pasture_open(text) from public, anon;
revoke all on function public.pasture_commit(int, jsonb, jsonb) from public, anon;
grant execute on function public.pasture_open(text) to authenticated;
grant execute on function public.pasture_commit(int, jsonb, jsonb) to authenticated;
