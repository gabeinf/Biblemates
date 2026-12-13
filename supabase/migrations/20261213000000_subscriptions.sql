-- Who is subscribed: written only by the revenuecat edge function (service role), readable by the owner.
create table if not exists public.subscriptions (
  user_id uuid not null references auth.users on delete cascade,
  entitlement text not null,
  active boolean not null,
  expires_at timestamptz,
  updated_at timestamptz not null default now(),
  last_event_at timestamptz not null default 'epoch',
  primary key (user_id, entitlement)
);

alter table public.subscriptions enable row level security;
drop policy if exists subscriptions_read_own on public.subscriptions;
create policy subscriptions_read_own on public.subscriptions for select using (user_id = auth.uid());
-- No insert/update/delete policies on purpose: clients never write.

-- Processed webhook event ids; RevenueCat retries, so each id must apply once. No policies = service role only.
create table if not exists public.revenuecat_events (
  id text primary key,
  received_at timestamptz not null default now()
);
alter table public.revenuecat_events enable row level security;

-- One transaction: skip duplicate event ids, ignore events older than the row, else upsert.
-- Returns false for a duplicate.
create or replace function public.apply_revenuecat_event(
  p_event_id text,
  p_user_id uuid,
  p_entitlements text[],
  p_expires_at timestamptz,
  p_event_at timestamptz
) returns boolean
language plpgsql security definer set search_path = public as $$
declare ent text;
begin
  insert into revenuecat_events (id) values (p_event_id) on conflict do nothing;
  if not found then return false; end if;
  foreach ent in array p_entitlements loop
    insert into subscriptions (user_id, entitlement, active, expires_at, last_event_at)
    values (p_user_id, ent, coalesce(p_expires_at > p_event_at, false), p_expires_at, p_event_at)
    on conflict (user_id, entitlement) do update
      set active = excluded.active, expires_at = excluded.expires_at,
          last_event_at = excluded.last_event_at, updated_at = now()
      where subscriptions.last_event_at <= excluded.last_event_at;
  end loop;
  return true;
end $$;
revoke all on function public.apply_revenuecat_event from public, anon, authenticated;
grant execute on function public.apply_revenuecat_event to service_role;
