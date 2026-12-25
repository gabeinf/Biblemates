-- pgTAP, run by `supabase test db` (or scripts/db-test.sh). Clothes you own: what the shop sells and gives, and what a sheep may wear.
begin;
select plan(47);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'), -- shops
  ('00000000-0000-0000-0000-0000000000a2'), -- someone else, same circle
  ('00000000-0000-0000-0000-0000000000a3'), -- dressed for free before the shop
  ('00000000-0000-0000-0000-0000000000a4'); -- buys a color before a look was ever saved
insert into public.circles (id, name, created_by) values ('00000000-0000-0000-0000-0000000000c1', 'Family', '00000000-0000-0000-0000-0000000000a1');
insert into public.circle_members (circle_id, user_id) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a2');

create function pg_temp.as_user(n int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a' || n, true)
$$;
create function pg_temp.uid(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000000a' || n)::uuid $$;
create function pg_temp.farm(o jsonb) returns jsonb language sql as $$
  select jsonb_build_object('day', 1, 'fd', public.pasture_day('UTC'), 'ch', 1, 'coins', 20, 'earned', 0) || o
$$;
create function pg_temp.wear(p_k text, p_c int) returns jsonb language sql as $$
  select jsonb_build_object('t', 'wear', 'd', 1, 'k', p_k, 'c', p_c)
$$;
-- Saves farm n with these coins after the given events.
create function pg_temp.buy(p_rev int, p_coins int, variadic p_ev jsonb[]) returns jsonb language sql as $$
  select public.pasture_commit(p_rev, pg_temp.farm(jsonb_build_object('coins', p_coins)), to_jsonb(p_ev))
$$;
create function pg_temp.look(n int) returns jsonb language sql as $$ select sheep_look from public.profiles where id = pg_temp.uid(n) $$;
create function pg_temp.wears(p_look jsonb) returns void language sql as $$
  update public.profiles set sheep_look = p_look where id = auth.uid()
$$;

-- ---------------------------------------------------------------- the first look
set local role authenticated;
select pg_temp.as_user(1);
select pg_temp.wears('{"name": "Pip", "wool": "butter", "skin": "rose", "blush": "coral", "ring": "iris", "lashes": true, "hat": "crown", "glasses": "sun", "neck": "bell"}');
select is(pg_temp.look(1), '{"name": "Pip", "wool": "butter", "skin": "rose", "blush": "coral", "ring": "iris", "lashes": true, "hat": "none", "glasses": "none", "neck": "none"}',
  'nothing to wear is owned at first; name, face, cheeks, lashes, backdrop and the first color are');
select is((select array[kind, id, source] from public.sheep_clothes), array['wool', 'butter', 'first'], 'the first color is written down');
select pg_temp.wears('{"name": "Pip", "wool": "choc"}');
select is(pg_temp.look(1) ->> 'wool', 'butter', 'another color is a dye: the first one stays');
select is(pg_temp.look(1) ->> 'hat', 'none', 'a missing part is none');
select pg_temp.wears('{"wool": "butter", "hat": {"id": "crown"}, "neck": ["bell"], "glasses": null}');
select is(pg_temp.look(1) - 'wool', '{"hat": "none", "neck": "none", "glasses": "none"}', 'odd values are none too');
select pg_temp.wears(null);
select is(pg_temp.look(1), null, 'no look is fine');
select pg_temp.wears('{"wool": "mint"}');
select is(pg_temp.look(1) ->> 'wool', 'butter', 'and does not make the next color the first');

-- ---------------------------------------------------------------- only the functions write
select throws_ok($$insert into public.sheep_clothes values ('00000000-0000-0000-0000-0000000000a1', 'hat', 'crown', 'shop')$$, '42501', null, 'nobody gives themselves clothes');
update public.sheep_clothes set id = 'choc';
delete from public.sheep_clothes;
select is((select string_agg(id, ' ') from public.sheep_clothes), 'butter', 'or changes or drops what is written');
select throws_ok($$select public.first_wool('00000000-0000-0000-0000-0000000000a1', 'choc')$$, '42501', null, 'or calls the writer');
select throws_ok($$insert into public.pasture_prices (kind, k, price) values ('wear', 'hat:halo', 1)$$, '42501', null, 'or puts a price on the halo');

-- ---------------------------------------------------------------- the gift
select is(public.pasture_open('UTC') -> 'clothes', '{"have": ["wool:butter"], "free": true}', 'the farm is told what is owned, and that a gift waits');
select throws_ok($$select pg_temp.buy(0, 20, pg_temp.wear('hat:straw', 0))$$, 'bad event', 'a later chapter is not on the house');
select throws_ok($$select pg_temp.buy(0, 20, pg_temp.wear('wool:choc', 0))$$, 'bad price', 'nor is dye');
select throws_ok($$select pg_temp.buy(0, 20, pg_temp.wear('hat:beanie', 0), pg_temp.wear('neck:bow', 0))$$, 'bad event', 'two gifts in one save are refused');
select is((select count(*)::int from public.sheep_clothes), 1, 'and a refused save gives neither');
select is(pg_temp.buy(0, 20, pg_temp.wear('hat:beanie', 0)) -> 'clothes', '{"have": ["wool:butter", "hat:beanie"], "free": false}', 'one thing from chapter 1 is');
select throws_ok($$select pg_temp.buy(1, 20, pg_temp.wear('neck:bow', 0))$$, 'bad event', 'once');
select throws_ok($$select pg_temp.buy(1, 20, pg_temp.wear('hat:beanie', 0))$$, 'bad event', 'also not the same again');
select is(pg_temp.buy(0, 20, pg_temp.wear('neck:bow', 0)) ->> 'ok', 'false', 'a second phone with the older farm is turned away');
select is((select string_agg(kind || ':' || id || ':' || source, ' ' order by kind) from public.sheep_clothes), 'hat:beanie:gift wool:butter:first', 'and took nothing');

-- ---------------------------------------------------------------- buying
reset role;
update public.pasture_farms set coins = 1000 where user_id = pg_temp.uid(1);
set local role authenticated;
select throws_ok($$select pg_temp.buy(1, 999, pg_temp.wear('neck:bow', 1))$$, 'bad price', 'the server knows the price');
select throws_ok($$select pg_temp.buy(1, 1000, pg_temp.wear('neck:bow', 180))$$, 'bad coins', 'and counts the coins');
select throws_ok($$select pg_temp.buy(1, 1180, pg_temp.wear('neck:bow', -180))$$, 'bad event', 'a price cannot be negative');
select throws_ok($$select pg_temp.buy(1, 400, pg_temp.wear('hat:straw', 600))$$, 'bad event', 'chapter 2 opens with chapter 2');
select throws_ok($$select pg_temp.buy(1, 1000, pg_temp.wear('hat:halo', 0))$$, 'bad event', 'the halo is never sold');
select throws_ok($$select pg_temp.buy(1, 999, pg_temp.wear('hat:halo', 1))$$, 'bad event', 'for any price');
select throws_ok($$select pg_temp.buy(1, 940, '{"t": "wear", "d": 1, "k": "path", "c": 60}')$$, 'bad event', 'nor is anything that is not to wear');
select throws_ok($$select pg_temp.buy(1, 840, pg_temp.wear('hat:beanie', 160))$$, 'bad event', 'what is owned cannot be bought');
select throws_ok($$select pg_temp.buy(1, 640, pg_temp.wear('neck:bow', 180), pg_temp.wear('neck:bow', 180))$$, 'bad event', 'or twice in one save');
select throws_ok($$select pg_temp.buy(1, 0, pg_temp.wear('wool:choc', 2500))$$, 'bad coins', 'nobody goes into debt');
select is((select count(*)::int from public.sheep_clothes), 2, 'a refused save sells nothing');
select is((select coins from public.pasture_farms), 1000, 'and costs nothing');
select is(pg_temp.buy(1, 420, pg_temp.wear('neck:bow', 180), pg_temp.wear('wool:mint', 400)) -> 'clothes' -> 'have', '["wool:butter", "hat:beanie", "neck:bow", "wool:mint"]', 'an honest purchase is owned');
select is((select coins from public.pasture_farms), 420, 'and paid');
select throws_ok($$select pg_temp.buy(2, 240, pg_temp.wear('neck:bow', 180))$$, 'bad event', 'and never bought twice');

-- ---------------------------------------------------------------- wearing
select pg_temp.wears('{"wool": "mint", "hat": "beanie", "neck": "bow", "glasses": "round"}');
select is(pg_temp.look(1), '{"wool": "mint", "hat": "beanie", "neck": "bow", "glasses": "none"}', 'what is owned is worn, the rest is not');
select pg_temp.wears('{"wool": "butter", "hat": "none", "neck": "scarf", "glasses": "beanie"}');
select is(pg_temp.look(1), '{"wool": "butter", "hat": "none", "neck": "none", "glasses": "none"}', 'the first color is always free to go back to, and a hat is no pair of glasses');

-- ---------------------------------------------------------------- other people
select pg_temp.as_user(2);
select is((select count(*)::int from public.sheep_clothes), 0, 'nobody sees the closet of another');
select pg_temp.wears('{"wool": "cream", "hat": "beanie"}');
select is(pg_temp.look(2) ->> 'hat', 'none', 'or wears from it');
select set_config('request.jwt.claim.sub', '', true);
select throws_ok($$select pg_temp.buy(2, 420, pg_temp.wear('glasses:round', 0))$$, 'not allowed', 'signed out there is nothing to buy');
reset role;

-- ---------------------------------------------------------------- a color before the first look
set local role authenticated;
select pg_temp.as_user(4);
select public.pasture_open('UTC');
reset role;
update public.pasture_farms set coins = 500 where user_id = pg_temp.uid(4);
set local role authenticated;
select is(pg_temp.buy(0, 100, pg_temp.wear('wool:mint', 400)) -> 'clothes' -> 'have', '["wool:cream", "wool:mint"]', 'a sheep without a saved look was cream');
reset role;

-- ---------------------------------------------------------------- the day the shop opens
alter table public.profiles disable trigger check_sheep_look;
update public.profiles set sheep_look = '{"name": "Clover", "wool": "char", "hat": "crown", "neck": "none"}' where id = pg_temp.uid(3);
alter table public.profiles enable trigger check_sheep_look;
update public.profiles set sheep_look = sheep_look where sheep_look is not null; -- the line of the migration
select is(pg_temp.look(3), '{"name": "Clover", "wool": "char", "hat": "none", "neck": "none", "glasses": "none"}', 'what was free comes off, the color stays');
select is((select array[id, source] from public.sheep_clothes where user_id = pg_temp.uid(3)), array['char', 'first'], 'and is theirs, dark or not');
select is(pg_temp.look(1) ->> 'wool', 'butter', 'running it again changes nothing');

-- sign-up writes the sheep of onboarding
select public.apply_onboarding(pg_temp.uid(2), '{"path": "solo", "look": {"name": "Bo", "wool": "sky", "hat": "crown"}}', 'Bo');
select is(pg_temp.look(2) - 'name', '{"wool": "cream", "hat": "none", "neck": "none", "glasses": "none"}', 'sign-up is checked too: this player was cream before');

delete from auth.users where id = pg_temp.uid(1);
select is((select count(*)::int from public.sheep_clothes where user_id = pg_temp.uid(1)), 0, 'deleting the account deletes its clothes');

select * from finish();
rollback;
