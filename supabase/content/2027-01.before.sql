-- The draft season of the first January file overlaps this one. It goes if it is still a draft that nobody walks on, and nothing else does.
delete from seasons s where s.id = 'new-beginnings-2027' and s.status = 'draft'
  and not exists (select 1 from season_walks w where w.season_id = s.id);
