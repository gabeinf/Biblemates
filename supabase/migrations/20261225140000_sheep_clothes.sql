-- Tabitha's clothes shop. What a sheep may wear is now owned: hats, glasses, neckwear and wool dye are bought in the pasture
-- (pasture_commit, event 'wear') or given, and written down here. Everyone starts with the wool color their sheep was made with.
-- Name, face, cheeks, lashes and backdrop stay free and are not listed.
--
-- profiles.sheep_look is checked whenever it is written: something not owned is saved as none, a dye not owned as the first color.
-- So accessories picked in the creator while everything was free come off here, once. The app says that a gift is waiting.

create table if not exists public.sheep_clothes (
  user_id uuid not null references auth.users on delete cascade,
  kind text not null check (kind in ('hat', 'glasses', 'neck', 'wool')),
  id text not null,
  -- first: the wool color the sheep was made with. gift: the one thing on the house. shop: bought. reward: for later.
  source text not null check (source in ('first', 'gift', 'shop', 'reward')),
  created_at timestamptz not null default now(),
  primary key (user_id, kind, id)
);
create unique index if not exists sheep_clothes_once on public.sheep_clothes (user_id, source) where source in ('first', 'gift');
alter table public.sheep_clothes enable row level security;
drop policy if exists sheep_clothes_read_own on public.sheep_clothes;
create policy sheep_clothes_read_own on public.sheep_clothes for select using (user_id = auth.uid());
-- No insert/update/delete policies on purpose: only the functions below write.

-- ---------------------------------------------------------------- prices
alter table public.pasture_prices drop constraint if exists pasture_prices_kind_check;
alter table public.pasture_prices add constraint pasture_prices_kind_check check (kind in ('crop', 'piece', 'tool', 'mat', 'one', 'wear'));
-- Generated from packages/pasture/src/prices.js; a Jest test (pasture-prices.test.ts) keeps them in sync. The halo is never sold.
insert into public.pasture_prices (kind, k, price, sell, chapter) values
  ('wear', 'neck:bandana', 120, null, 1),
  ('wear', 'hat:beanie', 160, null, 1),
  ('wear', 'neck:bow', 180, null, 1),
  ('wear', 'glasses:round', 220, null, 1),
  ('wear', 'hat:straw', 600, null, 2),
  ('wear', 'neck:scarf', 650, null, 2),
  ('wear', 'hat:party', 750, null, 2),
  ('wear', 'glasses:sun', 950, null, 2),
  ('wear', 'glasses:heart', 2100, null, 3),
  ('wear', 'hat:headcloth', 2250, null, 3),
  ('wear', 'neck:bell', 2500, null, 3),
  ('wear', 'hat:flowers', 2800, null, 3),
  ('wear', 'hat:crown', 10000, null, 4),
  ('wear', 'wool:cream', 400, null, 1),
  ('wear', 'wool:butter', 400, null, 1),
  ('wear', 'wool:peach', 400, null, 1),
  ('wear', 'wool:pink', 400, null, 1),
  ('wear', 'wool:sky', 400, null, 1),
  ('wear', 'wool:mint', 400, null, 1),
  ('wear', 'wool:mocha', 400, null, 1),
  ('wear', 'wool:lav', 2500, null, 1),
  ('wear', 'wool:char', 2500, null, 1),
  ('wear', 'wool:choc', 2500, null, 1)
on conflict (kind, k) do update set price = excluded.price, sell = excluded.sell, chapter = excluded.chapter;

-- ---------------------------------------------------------------- the look
-- The color a player's sheep was made with, theirs for good. Written down the first time it matters: p_wool is the color it has then.
create or replace function public.first_wool(p_user uuid, p_wool text) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into sheep_clothes (user_id, kind, id, source)
  select p_user, 'wool', coalesce((select split_part(k, ':', 2) from pasture_prices where kind = 'wear' and k = 'wool:' || p_wool), 'cream'), 'first'
   where not exists (select 1 from sheep_clothes where user_id = p_user and source = 'first')
  on conflict do nothing;
  return (select id from sheep_clothes where user_id = p_user and source = 'first');
end $$;
revoke all on function public.first_wool(uuid, text) from public, anon, authenticated;

create or replace function public.check_sheep_look() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  part text;
  wool text;
begin
  if jsonb_typeof(new.sheep_look) is distinct from 'object' then return new; end if; -- none yet, or nothing the app reads
  wool := first_wool(new.id, new.sheep_look ->> 'wool');
  foreach part in array array['hat', 'glasses', 'neck', 'wool'] loop
    if not exists (select 1 from sheep_clothes where user_id = new.id and kind = part and id = new.sheep_look ->> part) then
      new.sheep_look := new.sheep_look || jsonb_build_object(part, case when part = 'wool' then wool else 'none' end);
    end if;
  end loop;
  return new;
end $$;
revoke all on function public.check_sheep_look() from public, anon, authenticated;
drop trigger if exists check_sheep_look on public.profiles;
create trigger check_sheep_look before insert or update of sheep_look on public.profiles
  for each row execute function public.check_sheep_look();

-- Every sheep there is goes through the check once: its color is written down, and what was free comes off.
update public.profiles set sheep_look = sheep_look where sheep_look is not null and id in (select id from auth.users);

-- ---------------------------------------------------------------- the farm
-- What the app gets from both pasture functions: now also what is owned, the first wool color first, and whether Tabitha's gift waits.
create or replace function public.pasture_view(f public.pasture_farms, p_ok boolean) returns jsonb
language sql stable set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'ok', p_ok, 'rev', f.rev, 'state', case when p_ok and f.rev > 0 then null else f.state end, 'tz', f.tz,
    'now', floor(extract(epoch from pasture_now()) * 1000)::bigint,
    'offset', extract(epoch from (pasture_now() at time zone f.tz) - (pasture_now() at time zone 'UTC'))::int,
    'goals', least(3, (select count(*) from daily_goal_completions g
                        where g.user_id = f.user_id and g.day = date '1970-01-01' + pasture_day(f.tz)))::int,
    'gifts', coalesce((select jsonb_agg(jsonb_build_object('id', g.ref, 'from', g.source, 'c', g.contents) order by g.created_at, g.ref)
                         from (select * from pasture_gifts where user_id = f.user_id and claimed_at is null
                                order by created_at, ref limit 100) g), '[]'),
    'freezes', coalesce((select banked from streak_freeze_bank b where b.user_id = f.user_id), 0),
    'clothes', jsonb_build_object(
      'have', coalesce((select jsonb_agg(s.kind || ':' || s.id order by s.source <> 'first', s.created_at, s.kind, s.id)
                          from sheep_clothes s where s.user_id = f.user_id), '[]'),
      'free', not exists (select 1 from sheep_clothes s where s.user_id = f.user_id and s.source = 'gift')))
$$;

-- Saves the farm. As in 20261225130000_pasture_gifts.sql, plus one event:
--   {t: 'wear', k, c}   buys one thing to wear ("hat:beanie") at its price, or takes the one from chapter 1 that is free (c = 0).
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
  gift jsonb;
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
    if t is null or c is null or c < 0 or (c = 0 and t not in ('gift', 'wear')) or n < 1 or n > 999 then raise exception 'bad event'; end if;

    if t = 'gift' then
      -- Marked in this transaction: a gift is claimed exactly when the farm that holds it is saved, and never again.
      update pasture_gifts g set claimed_at = pasture_now()
       where g.user_id = uid and g.ref = e->>'id' and g.claimed_at is null returning g.contents into gift;
      if not found then raise exception 'bad event'; end if;
      if c <> coalesce((gift->>'coins')::int, 0) then raise exception 'bad price'; end if;
      bal := bal + c;

    elsif t = 'wear' then
      -- Tabitha: at the price of the shop, or 0 for the one thing from chapter 1 (no dye) that is on the house. Never twice: the keys of
      -- sheep_clothes let one row in for each thing, and one present for each player. Written in this transaction, or not at all.
      select * into p from pasture_prices where kind = 'wear' and pasture_prices.k = e->>'k';
      if p.price is null or p.chapter > new_ch then raise exception 'bad event'; end if;
      if c = 0 then
        if p.chapter <> 1 or p.k like 'wool:%' then raise exception 'bad price'; end if;
      elsif c <> p.price then
        raise exception 'bad price';
      end if;
      bal := bal - c;
      if bal < 0 then raise exception 'bad coins'; end if;
      perform first_wool(uid, (select sheep_look ->> 'wool' from profiles where profiles.id = uid));
      insert into sheep_clothes (user_id, kind, id, source)
      values (uid, split_part(p.k, ':', 1), split_part(p.k, ':', 2), case when c = 0 then 'gift' else 'shop' end)
      on conflict do nothing;
      if not found then raise exception 'bad event'; end if;

    elsif t = 'sale' then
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
      elsif t in ('bread', 'hen', 'coop', 'freeze') then
        select * into p from pasture_prices where kind = 'one' and pasture_prices.k = t;
      else
        raise exception 'bad event';
      end if;
      if t <> 'seed' then n := 1; end if;
      if p.price is null or c <> p.price * n then raise exception 'bad price'; end if;
      bal := bal - c;
      if bal < 0 then raise exception 'bad coins'; end if;
      if t = 'freeze' then
        insert into streak_freeze_bank (user_id, banked) values (uid, 0) on conflict do nothing;
        update streak_freeze_bank set banked = banked + 1 where user_id = uid and banked < 2;
        if not found then raise exception 'bad event'; end if;
      end if;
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
