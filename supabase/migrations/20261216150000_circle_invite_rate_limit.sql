-- Circle invite codes were 6 hex characters with no limit on wrong guesses. New circles now get 10
-- hex characters, and wrong guesses in join_circle / complete_onboarding are counted per user.
-- Existing codes are untouched and lookups stay exact-match, so old and new codes both join.
alter table public.circles
  alter column invite_code set default upper(substr(md5(gen_random_uuid()::text), 1, 10));

-- Server-only (RLS on, no policies): written by the SECURITY DEFINER functions below.
-- user_id is null for failures that have no signed-in user.
create table if not exists public.join_failures (
  user_id uuid references auth.users on delete cascade,
  at timestamptz not null default now()
);
alter table public.join_failures enable row level security;
create index if not exists join_failures_user_at_idx on public.join_failures (user_id, at);
create index if not exists join_failures_at_idx on public.join_failures (at); -- the daily cleanup

-- A wrong code must NOT raise: a raise rolls the transaction back, and the failure row with it.
-- Instead set the HTTP status for PostgREST (it commits) and return the error body supabase-js
-- reads as { message, code, details, hint }, so the app sees an error exactly as before.
create or replace function public.join_failed(uid uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  delete from join_failures where at < now() - interval '1 day';
  insert into join_failures (user_id) values (uid);
  perform set_config('response.status', '404', true);
  return jsonb_build_object('message', 'No circle found for that code', 'code', 'P0001', 'details', null, 'hint', null);
end $$;

-- Raises (nothing needs persisting then) once a user has 5 wrong codes in 15 minutes.
create or replace function public.join_throttle(uid uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from join_failures where user_id = uid and at > now() - interval '15 minutes') >= 5 then
    raise exception 'Too many wrong codes. Try again in a few minutes.';
  end if;
end $$;

revoke all on function public.join_failed(uuid) from public, anon, authenticated;
revoke all on function public.join_throttle(uuid) from public, anon, authenticated;

-- Same name and argument as before (the shipped app calls it). It now returns jsonb so a wrong
-- code can return an error body; a success returns the same circle row JSON as before.
drop function if exists public.join_circle(text);
create function public.join_circle(code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c circles;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  perform public.join_throttle(auth.uid());
  select * into c from circles where invite_code = upper(trim(code));
  if c.id is null then return public.join_failed(auth.uid()); end if;
  if exists (select 1 from circle_members where user_id = auth.uid()) then
    raise exception 'You are already in a circle';
  end if;
  insert into circle_members (circle_id, user_id) values (c.id, auth.uid());
  return to_jsonb(c);
end $$;

-- Provider sign-in path. Same arguments; returns null on success (it returned void), or the
-- error body for a wrong code. The code is checked before apply_onboarding so a wrong code
-- doesn't commit the profile answers either.
drop function if exists public.complete_onboarding(jsonb, text);
create function public.complete_onboarding(answers jsonb, display text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  -- Returning users who already belong to a circle keep it; their answers aren't overwritten.
  if exists (select 1 from circle_members where user_id = auth.uid()) then return null; end if;
  if answers ->> 'path' = 'join' then
    perform public.join_throttle(auth.uid());
    if not exists (select 1 from circles where invite_code = upper(trim(answers ->> 'inviteCode'))) then
      return public.join_failed(auth.uid());
    end if;
  end if;
  perform public.apply_onboarding(auth.uid(), answers, display);
  return null;
end $$;

revoke all on function public.complete_onboarding(jsonb, text) from public, anon;
grant execute on function public.complete_onboarding(jsonb, text) to authenticated;
