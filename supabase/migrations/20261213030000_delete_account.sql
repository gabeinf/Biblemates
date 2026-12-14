-- In-app account deletion (App Store requirement). Removes the caller's auth user only;
-- every user-owned table references auth.users on delete cascade.
create or replace function public.delete_account()
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
