-- The owner of a circle can rename it, replace its invite code, close it to new people and remove someone; and a circle with people
-- in it always has exactly one owner. Everything that changes who is in a circle locks the circle's row first, so two such changes
-- go one after the other. What the app may not do is refused here, whatever the app shows.

alter table public.circles add column if not exists open boolean not null default true;

-- Codes that were replaced, so that whoever still has one is told so. Server-only: RLS on, no policies.
create table if not exists public.old_invite_codes (
  code text primary key,
  circle_id uuid not null references public.circles on delete cascade
);
alter table public.old_invite_codes enable row level security;
revoke all on public.old_invite_codes from anon, authenticated;

-- What a player is told once, on whichever phone they open next: 'removed' from their circle, or now its 'owner'.
create table if not exists public.circle_news (
  user_id uuid primary key references auth.users on delete cascade,
  kind text not null check (kind in ('removed', 'owner')),
  seen boolean not null default false
);
alter table public.circle_news enable row level security;
revoke all on public.circle_news from anon, authenticated;
grant select, update (seen) on public.circle_news to authenticated;
drop policy if exists circle_news_read on public.circle_news;
create policy circle_news_read on public.circle_news for select using (user_id = auth.uid());
drop policy if exists circle_news_seen on public.circle_news;
create policy circle_news_seen on public.circle_news for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- An owner could write any column of the row directly: a guessable code, or somebody else as its creator. The functions below do it now.
drop policy if exists bm_circles_update on public.circles;

-- ---------------------------------------------------------------- one owner, always
-- Circles whose owner left before this rule: the longest member looks after them.
update public.circle_members m set role = case when m.user_id = h.user_id then 'owner' else 'member' end
  from (select distinct on (circle_id) circle_id, user_id from public.circle_members
         order by circle_id, (role = 'owner') desc, joined_at, user_id) h
 where m.circle_id = h.circle_id and (m.role = 'owner') <> (m.user_id = h.user_id);
-- Deleting the account in created_by deletes the circle, so it is always the owner's.
update public.circles c set created_by = m.user_id from public.circle_members m
 where m.circle_id = c.id and m.role = 'owner' and c.created_by <> m.user_id;
create unique index if not exists circle_one_owner on public.circle_members (circle_id) where role = 'owner';

-- As in 20261225170000_circle_limit.sql, and: a closed circle takes nobody, and the first one into an empty circle owns it.
create or replace function public.circle_seat() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  is_full boolean := circle_full(new.circle_id); -- locks the circle, so what is read below is the latest
begin
  if not (select open from circles where id = new.circle_id) then raise exception 'This circle is not taking new people right now.'; end if;
  if is_full then raise exception 'This circle is full. Start your own, or ask for another code.'; end if;
  if not exists (select 1 from circle_members where circle_id = new.circle_id and role = 'owner') then new.role := 'owner'; end if;
  if new.role = 'owner' then
    update circles set created_by = new.user_id where id = new.circle_id and created_by <> new.user_id;
  end if;
  update circle_news set seen = true where user_id = new.user_id and not seen;
  return new;
end $$;
revoke all on function public.circle_seat() from public, anon, authenticated;

-- Whoever goes, for whatever reason: an owner's place goes to the longest member. The update of the circle's row is also what the
-- other phones hear (realtime), so it is made even when nothing in it changes.
create or replace function public.circle_member_gone() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  heir uuid;
begin
  if old.role = 'owner' then
    select user_id into heir from circle_members where circle_id = old.circle_id order by joined_at, user_id limit 1;
    if heir is not null then
      update circle_members set role = 'owner' where circle_id = old.circle_id and user_id = heir;
      insert into circle_news (user_id, kind) values (heir, 'owner')
      on conflict (user_id) do update set kind = excluded.kind, seen = false;
    end if;
    update circle_news set seen = true where user_id = old.user_id and not seen;
  end if;
  update circles set created_by = coalesce(heir, created_by) where id = old.circle_id;
  return null;
end $$;
revoke all on function public.circle_member_gone() from public, anon, authenticated;
drop trigger if exists circle_member_gone on public.circle_members;
create trigger circle_member_gone after delete on public.circle_members for each row execute function public.circle_member_gone();

-- A new name of someone in it reaches the other phones the same way.
create or replace function public.circle_member_named() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update circles set name = name where id = (select circle_id from circle_members where user_id = new.id);
  return null;
end $$;
revoke all on function public.circle_member_named() from public, anon, authenticated;
drop trigger if exists circle_member_named on public.profiles;
create trigger circle_member_named after update of display_name on public.profiles
  for each row when (old.display_name is distinct from new.display_name) execute function public.circle_member_named();

create or replace function public.leave_circle() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform 1 from circles where id = my_circle_id() for no key update;
  delete from circle_members where user_id = auth.uid();
end $$;
revoke all on function public.leave_circle() from public, anon;
grant execute on function public.leave_circle() to authenticated;

-- As in 20261216160000_delete_account_keep_circle.sql; the trigger above now finds the new owner.
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not authenticated'; end if;
  perform 1 from circles where created_by = uid or id = my_circle_id() order by id for no key update;
  delete from circle_members where user_id = uid;
  -- never take a circle along that still has people in it
  update circles c set created_by = m.user_id from circle_members m where m.circle_id = c.id and m.role = 'owner' and c.created_by = uid;
  delete from auth.users where id = uid;
end $$;
revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;

-- ---------------------------------------------------------------- what the owner can do
-- The caller's circle, locked; an error unless they own it.
create or replace function public.owned_circle() returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  cid uuid := my_circle_id();
begin
  perform 1 from circles where id = cid for no key update;
  if not exists (select 1 from circle_members where circle_id = cid and user_id = auth.uid() and role = 'owner') then
    raise exception 'Only the owner can change the circle';
  end if;
  return cid;
end $$;
revoke all on function public.owned_circle() from public, anon, authenticated;

create or replace function public.replace_invite_code(p_circle uuid) returns void
language sql security definer set search_path = public, pg_temp as $$
  insert into old_invite_codes (code, circle_id) select invite_code, id from circles where id = p_circle on conflict do nothing;
  update circles set invite_code = default where id = p_circle;
$$;
revoke all on function public.replace_invite_code(uuid) from public, anon, authenticated;

create or replace function public.rename_circle(p_name text) returns public.circles
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  cid uuid := owned_circle();
  c circles;
begin
  if char_length(trim(coalesce(p_name, ''))) not between 1 and 60 then raise exception 'A circle name has 1 to 60 letters'; end if;
  update circles set name = trim(p_name) where id = cid returning * into c;
  return c;
end $$;

create or replace function public.refresh_invite_code() returns public.circles
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  cid uuid := owned_circle();
  c circles;
begin
  perform replace_invite_code(cid);
  select * into c from circles where id = cid;
  return c;
end $$;

create or replace function public.set_circle_open(p_open boolean) returns public.circles
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  cid uuid := owned_circle();
  c circles;
begin
  update circles set open = p_open where id = cid returning * into c;
  return c;
end $$;

-- Asked again after a lost answer it finds nobody, and changes nothing. The code goes first: it needs the stronger lock on the
-- circle, which must not wait for somebody who waits for the streak that the delete locks.
create or replace function public.remove_member(p_user uuid) returns public.circles
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  cid uuid := owned_circle();
  c circles;
begin
  if p_user = auth.uid() then raise exception 'The owner leaves the circle instead'; end if;
  if exists (select 1 from circle_members where circle_id = cid and user_id = p_user) then
    perform replace_invite_code(cid);
    delete from circle_members where circle_id = cid and user_id = p_user;
    insert into circle_news (user_id, kind) values (p_user, 'removed')
    on conflict (user_id) do update set kind = excluded.kind, seen = false;
  end if;
  select * into c from circles where id = cid;
  return c;
end $$;

revoke all on function public.rename_circle(text) from public, anon;
revoke all on function public.refresh_invite_code() from public, anon;
revoke all on function public.set_circle_open(boolean) from public, anon;
revoke all on function public.remove_member(uuid) from public, anon;
grant execute on function public.rename_circle(text) to authenticated;
grant execute on function public.refresh_invite_code() to authenticated;
grant execute on function public.set_circle_open(boolean) to authenticated;
grant execute on function public.remove_member(uuid) to authenticated;

-- ---------------------------------------------------------------- coming in
-- As in 20261223120000_onboarding_circle.sql. A closed circle and a replaced code are errors with the words to show: apps from
-- before this know only "found" and "not found", and must not offer to join.
create or replace function public.preview_circle(code text)
returns table (name text, members bigint) language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  k text := upper(trim(code));
  c circles;
begin
  if k !~ '^[0-9A-F]{6,12}$' then return; end if;
  select * into c from circles where invite_code = k;
  if c.id is null then
    if exists (select 1 from old_invite_codes o where o.code = k) then raise exception 'This code no longer works. Ask for a new one.'; end if;
    return;
  end if;
  if not c.open then raise exception 'This circle is not taking new people right now.'; end if;
  return query select c.name, (select count(*) from circle_members m where m.circle_id = c.id);
end $$;
revoke all on function public.preview_circle(text) from public;
grant execute on function public.preview_circle(text) to anon, authenticated;

-- As in 20261216150000_circle_invite_rate_limit.sql. The code is read under the circle's lock: somebody just removed cannot slip
-- back in with the code that goes with them.
create or replace function public.join_circle(code text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  k text := upper(trim(code));
  c circles;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  perform public.join_throttle(auth.uid());
  select * into c from circles where invite_code = k for no key update;
  if c.id is null then
    if exists (select 1 from old_invite_codes o where o.code = k) then raise exception 'This code no longer works. Ask for a new one.'; end if;
    return public.join_failed(auth.uid());
  end if;
  if exists (select 1 from circle_members where user_id = auth.uid()) then
    raise exception 'You are already in a circle';
  end if;
  insert into circle_members (circle_id, user_id) values (c.id, auth.uid());
  select * into c from circles where id = c.id;
  return to_jsonb(c);
end $$;

-- As in 20261225170000_circle_limit.sql: a circle that closed, or a code that was replaced, while someone signs up costs them the
-- seat, not the account.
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
    select id into default_study from studies order by slug = 'faith-over-fear' desc limit 1;
    if default_study is not null then
      insert into circle_studies (circle_id, study_id) values (c.id, default_study);
    end if;
  end if;

  -- The lesson was done before the account existed; its reward is given once, whichever way the player goes on.
  if d ->> 'path' in ('solo', 'join', 'create') then perform public.grant_onboarding_seeds(uid); end if;
end $$;
revoke all on function public.apply_onboarding(uuid, jsonb, text) from public, anon, authenticated;

-- As in 20261227125000_onboarding_existing.sql: a replaced code is not a wrong guess.
create or replace function public.complete_onboarding(answers jsonb, display text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  k text := upper(trim(answers ->> 'inviteCode'));
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  perform 1 from profiles where id = auth.uid() for update;
  if public.has_played(auth.uid()) then return null; end if;
  if answers ->> 'path' = 'join' then
    perform public.join_throttle(auth.uid());
    if not exists (select 1 from circles where invite_code = k) and not exists (select 1 from old_invite_codes where code = k) then
      return public.join_failed(auth.uid());
    end if;
  end if;
  perform public.apply_onboarding(auth.uid(), answers, display);
  return null;
end $$;
revoke all on function public.complete_onboarding(jsonb, text) from public, anon;
grant execute on function public.complete_onboarding(jsonb, text) to authenticated;

-- ---------------------------------------------------------------- the other phones
-- A circle's row to its members, a player's news to that player: realtime applies the read policies above.
do $$
declare t text;
begin
  foreach t in array array['circles', 'circle_news'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
