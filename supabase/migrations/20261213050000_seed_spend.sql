-- Seeds can be spent: negative ledger rows, written only by redeem() below.
-- Prices and cap mirror apps/mobile/src/lib/seeds.ts (FREEZE_COST, MAX_BANKED_FREEZES); a Jest test keeps them in sync.
alter table public.seed_ledger drop constraint if exists seed_ledger_amount_check;
alter table public.seed_ledger add constraint seed_ledger_amount_check check (amount <> 0);
alter table public.seed_ledger drop constraint if exists seed_ledger_reason_check;
alter table public.seed_ledger add constraint seed_ledger_reason_check
  check (reason in ('day', 'reflection', 'spend'));
-- Earn rows stay positive and spend rows negative, so a bad insert can't flip the sign.
alter table public.seed_ledger drop constraint if exists seed_ledger_sign_check;
alter table public.seed_ledger add constraint seed_ledger_sign_check
  check ((reason = 'spend') = (amount < 0));

-- Bought streak freezes waiting to be used. Written only by redeem().
create table if not exists public.streak_freeze_bank (
  user_id uuid primary key references auth.users on delete cascade,
  banked int not null default 0 check (banked between 0 and 2)
);
alter table public.streak_freeze_bank enable row level security;
drop policy if exists streak_freeze_bank_read_own on public.streak_freeze_bank;
create policy streak_freeze_bank_read_own on public.streak_freeze_bank for select using (user_id = auth.uid());

-- Buys one item: balance check, ledger row and bank update in one transaction. Never goes negative.
-- Returns the new balance. Errors: 'unknown item', 'insufficient seeds', 'bank full'.
create or replace function public.redeem(p_item text)
returns int
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  price int;
  balance int;
begin
  if uid is null then raise exception 'not allowed'; end if;
  if p_item = 'streak_freeze' then price := 50; else raise exception 'unknown item'; end if;

  -- Serialise this user's spends so two concurrent calls can't both pass the balance check.
  perform pg_advisory_xact_lock(hashtextextended('seed_redeem:' || uid, 0));

  select coalesce(sum(amount), 0) into balance from seed_ledger where user_id = uid;
  if balance < price then raise exception 'insufficient seeds'; end if;

  insert into streak_freeze_bank (user_id, banked) values (uid, 0) on conflict do nothing;
  update streak_freeze_bank set banked = banked + 1 where user_id = uid and banked < 2;
  if not found then raise exception 'bank full'; end if;

  insert into seed_ledger (user_id, amount, reason, ref) values (uid, -price, 'spend', p_item || ':' || gen_random_uuid());
  return balance - price;
end $$;

revoke all on function public.redeem(text) from public, anon;
grant execute on function public.redeem(text) to authenticated;
