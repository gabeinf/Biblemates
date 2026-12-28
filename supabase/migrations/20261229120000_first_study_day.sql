-- A circle's first study began on the server's day, which is UTC: for whoever signed up in an American evening that is tomorrow, so
-- the next day was day 1 again, already read. Now it begins on the player's own day; at sign-up their zone is not known yet, and
-- season_day() takes the app's default, New York. Studies after the first already do (begin_circle_study).
alter table public.circle_studies alter column started_on set default public.season_day(auth.uid(), public.pasture_now());
