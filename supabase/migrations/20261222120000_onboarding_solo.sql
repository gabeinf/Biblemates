-- Onboarding v2: sign-up comes after the first lesson, and no circle is asked for. A new account is `solo`: the profile
-- (display name; the sheep look is synced by the app afterwards) and no circle. Both `solo` and `join` also get the 5 seeds
-- the lesson earned, once, through the seed ledger (reason 'session', ref 'onboarding-lesson'). `create` stays so a client
-- built before this change keeps working.
--
-- The amount mirrors LESSON_SEEDS in apps/mobile/src/lib/onboarding-lesson.ts. Like the guided-session seeds, a modified
-- client can't get more than this: the row is unique per user and the amount is fixed here.

create or replace function public.grant_onboarding_seeds(uid uuid)
returns void language sql security definer set search_path = public as $$
  insert into seed_ledger (user_id, amount, reason, ref)
  values (uid, 5, 'session', 'onboarding-lesson')
  on conflict (user_id, reason, ref) do nothing;
$$;
revoke all on function public.grant_onboarding_seeds(uuid) from public, anon, authenticated;

-- Provider sign-in path (complete_onboarding) and the shared body of handle_new_user.
create or replace function public.apply_onboarding(uid uuid, d jsonb, display text)
returns void language plpgsql security definer set search_path = public as $$
declare
  c circles;
  default_study uuid;
begin
  -- The answers that used to be asked here (intent, referral source) are no longer sent: keep what an older sign-up saved.
  update public.profiles set
    display_name = coalesce(display, display_name),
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
      left(coalesce(display, 'My') || '''s circle', 60),
      uid,
      (d ->> 'daysPerWeek')::smallint,
      d #>> '{stakes,kind}',
      d #>> '{stakes,label}'
    ) returning * into c;
    insert into circle_members (circle_id, user_id, role) values (c.id, uid, 'owner');
    select id into default_study from studies order by slug = 'faith-over-fear' desc limit 1;
    if default_study is not null then
      insert into circle_studies (circle_id, study_id) values (c.id, default_study);
    end if;
  end if;

  if d ->> 'path' in ('solo', 'join') then perform public.grant_onboarding_seeds(uid); end if;
end $$;

revoke all on function public.apply_onboarding(uuid, jsonb, text) from public, anon, authenticated;

-- Email sign-up: the answers ride in the sign-up call's metadata and are applied in the same transaction as the account.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  d jsonb := new.raw_user_meta_data -> 'onboarding';
  display text := coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1));
begin
  insert into public.profiles (id, display_name, intent, referral_source, referral_other)
  values (new.id, display, d ->> 'intent', d #>> '{source,id}', d #>> '{source,other}')
  on conflict (id) do update set
    display_name = coalesce(public.profiles.display_name, excluded.display_name),
    intent = excluded.intent,
    referral_source = excluded.referral_source,
    referral_other = excluded.referral_other;
  insert into public.notification_prefs (user_id) values (new.id) on conflict do nothing;

  -- Raising aborts the sign-up, so the app can show the error and keep the user on step 8.
  if d is not null then perform public.apply_onboarding(new.id, d, display); end if;
  return new;
end $$;
