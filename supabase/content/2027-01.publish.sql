-- Publishes 2027-01. Run it after the drafts, once they are read.
begin;
update content_daily set status = 'published' where day in ('2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09', '2027-01-10', '2027-01-11', '2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15', '2027-01-16', '2027-01-17', '2027-01-18', '2027-01-19', '2027-01-20', '2027-01-21', '2027-01-22', '2027-01-23', '2027-01-24', '2027-01-25', '2027-01-26', '2027-01-27', '2027-01-28', '2027-01-29', '2027-01-30', '2027-01-31') and status = 'draft';
update content_weekly set status = 'published' where week in ('2027-01-03', '2027-01-10', '2027-01-17', '2027-01-24', '2027-01-31') and status = 'draft';
update studies set status = 'published' where slug in ('if-you-only-knew', 'called-anyway', 'enough') and status = 'draft';
update reading_plans set status = 'published' where id in ('who-god-says', 'when-it-is-heavy') and status = 'draft';
update seasons set status = 'published' where id in ('every-hour-2027') and status = 'draft';
commit;
