-- Logging in never overwrites a player. complete_onboarding (Apple) protected only members of a circle: a player without
-- one had their name and sheep overwritten. Now an account with a sheep, a circle, a farm or anything earned keeps it all.

create or replace function public.has_played(uid uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from profiles where id = uid and sheep_look is not null)
      or exists (select 1 from circle_members where user_id = uid)
      or exists (select 1 from seed_ledger where user_id = uid)
      or exists (select 1 from pasture_gifts where user_id = uid)
      or exists (select 1 from pasture_farms where user_id = uid);
$$;
revoke all on function public.has_played(uuid) from public, anon, authenticated;

-- As in 20261216150000_circle_invite_rate_limit.sql, with the wider check. The row lock makes two calls go one after the other.
create or replace function public.complete_onboarding(answers jsonb, display text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  perform 1 from profiles where id = auth.uid() for update;
  if public.has_played(auth.uid()) then return null; end if;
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
