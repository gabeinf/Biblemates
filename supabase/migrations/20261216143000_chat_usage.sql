-- Free chat usage counter. Messages and conversations are deletable by the client, so counting them
-- let users reset the free allowance. This table has RLS on and no policies: only the server's
-- direct Postgres connection (which bypasses RLS) reads or writes it.
create table if not exists public.chat_usage (
  user_id uuid primary key references auth.users on delete cascade,
  used int not null default 0 check (used >= 0)
);
alter table public.chat_usage enable row level security;

-- Seed with what each user has already used, so nobody gets a fresh allowance on rollout.
insert into public.chat_usage (user_id, used)
select c.user_id, count(*)::int
from public.messages m
join public.conversations c on c.id = m.conversation_id
where m.role = 'user'
group by c.user_id
on conflict (user_id) do nothing;
