-- delete_account: a circle creator leaving must not delete the circle for everyone else.
-- Hand each circle they created to its oldest other member; circles with nobody else still cascade away.
create or replace function public.delete_account()
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  uid uuid := auth.uid();
  c record;
  heir uuid;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  for c in select id from circles where created_by = uid loop
    select user_id into heir from circle_members
     where circle_id = c.id and user_id <> uid
     order by joined_at, user_id limit 1;
    if heir is not null then
      update circles set created_by = heir where id = c.id;
      update circle_members set role = 'owner' where circle_id = c.id and user_id = heir;
    end if;
  end loop;
  delete from auth.users where id = uid;
end $$;

revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
