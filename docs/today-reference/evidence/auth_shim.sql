create role anon nologin; create role authenticated nologin; create role service_role nologin;
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'sub', '')::uuid $$;
create function auth.role() returns text language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'role',''),'anon') $$;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true),'')::jsonb,'{}'::jsonb) $$;
grant usage on schema auth to anon, authenticated; grant usage on schema public to anon, authenticated;
create schema extensions; 
-- minimal pgTAP shim (the real pgTAP is not installed here): same call shapes the repo's tests use
create temp table if not exists _t (n int, ok bool, d text);
create schema tap; 
