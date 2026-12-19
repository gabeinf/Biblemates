create table if not exists public._tap (n serial, ok bool, d text);
grant all on public._tap to public; grant all on sequence public._tap_n_seq to public;
create or replace function public.plan(int) returns text language sql as $$ select '1..' || $1 $$;
create or replace function public.ok(b bool, d text default '') returns text language plpgsql as $$ begin insert into public._tap(ok,d) values (coalesce(b,false), d); return (case when b then 'ok ' else 'NOT OK ' end) || d; end $$;
create or replace function public.is(a anyelement, b anyelement, d text default '') returns text language plpgsql as $$ declare r bool := a is not distinct from b; begin insert into public._tap(ok,d) values (r, d || case when r then '' else ' (got ' || coalesce(a::text,'NULL') || ', want ' || coalesce(b::text,'NULL') || ')' end); return (case when r then 'ok ' else 'NOT OK ' end) || d; end $$;
create or replace function public.lives_ok(sql text, d text default '') returns text language plpgsql as $$ begin execute sql; return public.ok(true, d); exception when others then return public.ok(false, d || ' ' || sqlerrm); end $$;
create or replace function public.throws_ok(sql text, a text default null, b text default null, c text default null) returns text language plpgsql as $$
declare code text; msg text; d text;
begin
  if c is not null then code := a; msg := b; d := c;            -- (sql, errcode, errmsg, desc)
  elsif length(a) = 5 and b is null then code := a; d := '';  -- (sql, errcode)
  elsif length(a) = 5 then code := a; d := b;                  -- (sql, errcode, desc) with null msg handled by caller
  else msg := a; d := coalesce(b, ''); end if;
  begin execute sql; return public.ok(false, d || ' (did not throw)');
  exception when others then
    return public.ok((code is null or sqlstate = code) and (msg is null or sqlerrm = msg), d || ' [' || sqlstate || ': ' || sqlerrm || ']');
  end;
end $$;
create or replace function public.finish() returns text language sql as $$ select format('%s passed, %s failed', count(*) filter (where ok), count(*) filter (where not ok)) from public._tap $$;
