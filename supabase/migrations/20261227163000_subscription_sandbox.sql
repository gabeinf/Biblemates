-- TestFlight purchases run in Apple's sandbox. They count like any other; the row now says which it was. An event without an end is a gift
-- for good (the webhook gives an end to those that take something away), and a subscription can move to another account.
alter table public.subscriptions add column if not exists sandbox boolean not null default false;
update public.subscriptions set sandbox = true; -- the app was never sold: every purchase until now was a test
-- Since when without a break; one of less than a day (a renewal that is heard late) is none.
alter table public.subscriptions add column if not exists since timestamptz not null default 'epoch';

-- One more argument, with a default: the webhook deployed before this one keeps working.
drop function if exists public.apply_revenuecat_event(text, uuid, text[], timestamptz, timestamptz);
create or replace function public.apply_revenuecat_event(
  p_event_id text,
  p_user_id uuid,
  p_entitlements text[],
  p_expires_at timestamptz,
  p_event_at timestamptz,
  p_sandbox boolean default false
) returns boolean
language plpgsql security definer set search_path = public as $$
declare ent text;
begin
  insert into revenuecat_events (id) values (p_event_id) on conflict do nothing;
  if not found then return false; end if;
  foreach ent in array p_entitlements loop
    insert into subscriptions (user_id, entitlement, active, expires_at, last_event_at, sandbox, since)
    values (p_user_id, ent, coalesce(p_expires_at > p_event_at, true), p_expires_at, p_event_at, p_sandbox, p_event_at)
    on conflict (user_id, entitlement) do update
      set active = excluded.active, expires_at = excluded.expires_at,
          last_event_at = excluded.last_event_at, sandbox = excluded.sandbox, updated_at = now(),
          since = case when coalesce(subscriptions.expires_at + interval '1 day' >= excluded.last_event_at, subscriptions.active)
                       then subscriptions.since else excluded.since end
      where subscriptions.last_event_at <= excluded.last_event_at
        -- the end of a test never ends a subscription that is paid for
        and not (excluded.sandbox and not subscriptions.sandbox and subscriptions.active
                 and coalesce(subscriptions.expires_at > excluded.last_event_at, true));
  end loop;
  return true;
end $$;
revoke all on function public.apply_revenuecat_event(text, uuid, text[], timestamptz, timestamptz, boolean) from public, anon, authenticated;
grant execute on function public.apply_revenuecat_event(text, uuid, text[], timestamptz, timestamptz, boolean) to service_role;

-- Restored on another account: the store moves the subscription there, and only says between whom. What the first ones had goes along.
create or replace function public.transfer_subscriptions(p_event_id text, p_from uuid[], p_to uuid, p_event_at timestamptz) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  insert into revenuecat_events (id) values (p_event_id) on conflict do nothing;
  if not found then return false; end if;
  insert into subscriptions as s (user_id, entitlement, active, expires_at, last_event_at, sandbox, since)
  select distinct on (entitlement) p_to, entitlement, true, expires_at, p_event_at, sandbox, p_event_at from subscriptions
   where user_id = any (p_from) and user_id <> p_to and active order by entitlement, expires_at desc nulls first
  on conflict (user_id, entitlement) do update
    set active = true, expires_at = excluded.expires_at, last_event_at = excluded.last_event_at, sandbox = excluded.sandbox, since = excluded.since, updated_at = now()
    where not s.active or s.expires_at < excluded.expires_at or excluded.expires_at is null;
  update subscriptions set active = false, expires_at = least(expires_at, p_event_at), last_event_at = p_event_at, updated_at = now()
   where user_id = any (p_from) and user_id <> p_to and active;
  return true;
end $$;
revoke all on function public.transfer_subscriptions(text, uuid[], uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.transfer_subscriptions(text, uuid[], uuid, timestamptz) to service_role;
