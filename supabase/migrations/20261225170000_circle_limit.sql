-- At most six in a circle, held by the server. A trigger on circle_members, so every way in is covered: join_circle, both sign-ups
-- and whatever comes later. A circle that is already larger keeps everyone; only nobody new comes in.

-- Whether a circle has no seat left. Locks its row first: two people taking the last seat go one after the other, and the second
-- counts the first. (NO KEY UPDATE: rows that only refer to the circle, like a lit fire, do not wait.)
create or replace function public.circle_full(p_circle uuid) returns boolean
language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  perform 1 from circles where id = p_circle for no key update;
  return (select count(*) from circle_members where circle_id = p_circle) >= 6;
end $$;
revoke all on function public.circle_full(uuid) from public, anon, authenticated;

-- The words are what the app shows. join_circle has already said "You are already in a circle" to a member of this one.
create or replace function public.circle_seat() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if circle_full(new.circle_id) then raise exception 'This circle is full. Start your own, or ask for another code.'; end if;
  return new;
end $$;
revoke all on function public.circle_seat() from public, anon, authenticated;
drop trigger if exists circle_seat on public.circle_members;
create trigger circle_seat before insert on public.circle_members for each row execute function public.circle_seat();

-- As in 20261223120000_onboarding_circle.sql, but the last seat may go while someone signs up. The account is made all the same,
-- without a circle, and the app then offers to start one.
create or replace function public.apply_onboarding(uid uuid, d jsonb, display text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c circles;
  default_study uuid;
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
    select * into c from circles where invite_code = upper(trim(d ->> 'inviteCode'));
    if c.id is null then raise exception 'No circle found for that code'; end if;
    if not circle_full(c.id) then insert into circle_members (circle_id, user_id) values (c.id, uid); end if;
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
