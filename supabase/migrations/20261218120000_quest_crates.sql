-- Quest crates: a daily chest opened at 2 / 4 / 5 finished quests. One claim per user, day and tier.
-- The tiers and amounts mirror apps/mobile/src/lib/quests.ts (CRATES); a Jest test keeps them in sync.
-- shortcut: the client reports how many quests it finished (p_done) because quest progress lives on the
-- device. Worst case a modified client claims all three crates (70 seeds) per day. Upgrade to server-side
-- quest events if crate farming shows up in the ledger.
alter table public.seed_ledger drop constraint if exists seed_ledger_reason_check;
alter table public.seed_ledger add constraint seed_ledger_reason_check
  check (reason in ('day', 'reflection', 'spend', 'quest'));

create table if not exists public.quest_crate_claims (
  user_id uuid not null references auth.users on delete cascade,
  day date not null,
  tier smallint not null check (tier between 0 and 2),
  created_at timestamptz not null default now(),
  primary key (user_id, day, tier)
);
alter table public.quest_crate_claims enable row level security;
drop policy if exists quest_crate_claims_read_own on public.quest_crate_claims;
create policy quest_crate_claims_read_own on public.quest_crate_claims for select using (user_id = auth.uid());
-- No insert/update/delete policies on purpose: only claim_quest_crate() writes.

-- Opens one crate. Idempotent: a repeat call (offline retry, double tap) pays nothing and returns 0.
-- p_day is the user's local day: up to a day ahead of the server's date, and up to a week behind so a crate
-- opened offline can still be paid when the phone reconnects.
-- Errors: 'not allowed', 'bad tier', 'bad day', 'crate not ready'. Returns the seeds paid.
create or replace function public.claim_quest_crate(p_day date, p_tier int, p_done int)
returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  need int;
  amount int;
begin
  if uid is null then raise exception 'not allowed'; end if;
  if p_tier = 0 then need := 2; amount := 10;
  elsif p_tier = 1 then need := 4; amount := 20;
  elsif p_tier = 2 then need := 5; amount := 40;
  else raise exception 'bad tier'; end if;
  if p_day is null or p_day < current_date - 7 or p_day > current_date + 1 then raise exception 'bad day'; end if;
  if coalesce(p_done, 0) < need then raise exception 'crate not ready'; end if;

  insert into quest_crate_claims (user_id, day, tier) values (uid, p_day, p_tier) on conflict do nothing;
  if not found then return 0; end if;

  insert into seed_ledger (user_id, amount, reason, ref)
  values (uid, amount, 'quest', 'crate:' || p_day || ':' || p_tier)
  on conflict (user_id, reason, ref) do nothing;
  return amount;
end $$;

revoke all on function public.claim_quest_crate(date, int, int) from public, anon;
grant execute on function public.claim_quest_crate(date, int, int) to authenticated;
