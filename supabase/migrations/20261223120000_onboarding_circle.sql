-- Onboarding v2, the circle steps: the new sign-up writes the circle the player named (or joins the one they found), the
-- display name and the sheep they made, and pays the lesson's 5 seeds on every path. Run by hand: this file is not applied
-- by the app.
--
--   create  { path, circleName, daysPerWeek, look }  a circle named by the player; stakes are optional (null is fine)
--   join    { path, inviteCode, look }               the circle behind the invite code
--   solo    { path }                                 kept so a client built before this change keeps working
--
-- Both sign-in routes end here: handle_new_user (email: the answers ride in the sign-up metadata) and complete_onboarding
-- (Apple: called once the session exists) both call apply_onboarding, so this one function is the change.

alter table public.profiles add column if not exists sheep_look jsonb;

create or replace function public.apply_onboarding(uid uuid, d jsonb, display text)
returns void language plpgsql security definer set search_path = public as $$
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
    insert into circle_members (circle_id, user_id) values (c.id, uid);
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

  -- The lesson was done before the account existed; its 5 seeds are paid once, whichever way the player goes on.
  if d ->> 'path' in ('solo', 'join', 'create') then perform public.grant_onboarding_seeds(uid); end if;
end $$;

revoke all on function public.apply_onboarding(uuid, jsonb, text) from public, anon, authenticated;

-- What a joiner sees before signing up (step 11): the name and size of the circle behind an invite code. Read-only and
-- callable signed out, so it answers only for a well-formed code and reveals nothing but the name and the head count.
create or replace function public.preview_circle(code text)
returns table (name text, members bigint) language sql stable security definer set search_path = public as $$
  select c.name, (select count(*) from circle_members m where m.circle_id = c.id)
  from circles c
  where upper(trim(code)) ~ '^[0-9A-F]{6,12}$' and c.invite_code = upper(trim(code))
  limit 1;
$$;

revoke all on function public.preview_circle(text) from public;
grant execute on function public.preview_circle(text) to anon, authenticated;
