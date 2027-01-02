-- Publishes 2027-02. Run it after the drafts, once they are read.
begin;
update content_daily set status = 'published' where day in ('2027-02-01', '2027-02-02', '2027-02-03', '2027-02-04', '2027-02-05', '2027-02-06', '2027-02-07', '2027-02-08', '2027-02-09', '2027-02-10', '2027-02-11', '2027-02-12', '2027-02-13', '2027-02-14', '2027-02-15', '2027-02-16', '2027-02-17', '2027-02-18', '2027-02-19', '2027-02-20', '2027-02-21', '2027-02-22', '2027-02-23', '2027-02-24', '2027-02-25', '2027-02-26', '2027-02-27', '2027-02-28') and status = 'draft';
update content_weekly set status = 'published' where week in ('2027-02-07', '2027-02-14', '2027-02-21', '2027-02-28') and status = 'draft';
update studies set status = 'published' where slug in ('interrupted', 'strange-land', 'come-as-you-are') and status = 'draft';
update reading_plans set status = 'published' where id in ('small-yes-7', 'letters-psalms-10') and status = 'draft';
update seasons set status = 'published' where id in ('open-arms-2027') and status = 'draft';
commit;
