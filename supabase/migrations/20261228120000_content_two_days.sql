-- A day in content_daily counts for two days, or until the next published one; it can carry a session for each quest and the pray and
-- love goals of Today: docs/content.md. Which row counts on a day is decided on the phone (apps/mobile/src/lib/content.ts).
-- Finishing, seeds and crates stay by the day. Weeks are as in 20261227130000_content_schedule.sql.

alter table public.content_daily add column if not exists scripts jsonb, add column if not exists goals jsonb;

-- The second day of a row is a day further back: "yesterday" is two behind the server's day in the west.
drop policy if exists content_daily_read on public.content_daily;
create policy content_daily_read on public.content_daily for select to authenticated
  using (status = 'published' and day between current_date - 2 and current_date + 7);

-- check_content_script, whose reason names the session it is about.
create or replace function public.check_content_session(p jsonb, p_name text) returns void
language plpgsql stable set search_path = public, pg_temp as $$
begin
  perform check_content_script(p);
exception when raise_exception then
  raise exception '%: %', p_name, regexp_replace(sqlerrm, '^script:? ', '');
end $$;

create or replace function public.check_content_daily() returns trigger
language plpgsql set search_path = public, pg_temp as $$
declare
  k text;
  v jsonb;
  extra text;
  i int := 0;
begin
  perform check_content_quests(new.quests, array['read', 'question', 'verse', 'gratitude'], 4, false);
  if new.passage is not null and not content_ref_ok(new.passage, false) then raise exception 'passage: a chapter like PSA.23 is needed'; end if;

  if new.scripts is not null then
    if jsonb_typeof(new.scripts) <> 'array' or jsonb_array_length(new.scripts) > 4 then raise exception 'scripts: a list of 0 to 4 sessions is needed'; end if;
    for v in select * from jsonb_array_elements(new.scripts) loop
      i := i + 1;
      perform check_content_session(v, 'scripts, session ' || i);
    end loop;
    select e ->> 'quest' into k from jsonb_array_elements(new.scripts) e group by 1 having count(*) > 1 limit 1;
    if found then raise exception 'scripts: one session for each quest, % has more', k; end if;
  end if;

  if new.goals is not null then
    if jsonb_typeof(new.goals) <> 'object' then raise exception 'goals: an object with pray and love is needed'; end if;
    for k, v in select * from jsonb_each(new.goals) loop
      if k not in ('pray', 'love') then raise exception 'goals: only pray and love can be set, not %', k; end if;
      if jsonb_typeof(v) <> 'object' then raise exception 'goals: % needs a title and a tag', k; end if;
      if not content_text_ok(v -> 'title', 36) then raise exception 'goals: % needs a title of 1 to 36 characters', k; end if;
      if not content_text_ok(v -> 'tag', 28) then raise exception 'goals: % needs a tag of 1 to 28 characters', k; end if;
      select o into extra from jsonb_object_keys(v) o where o not in ('title', 'tag', 'session') limit 1;
      if found then raise exception 'goals: % has title, tag and session, not %', k, extra; end if;
      -- a goal's session names no quest: any one passes that check
      if v ? 'session' then perform check_content_session((v -> 'session') || '{"quest": "read"}', 'goals, session of ' || k); end if;
    end loop;
  end if;
  return new;
end $$;
revoke all on function public.check_content_session(jsonb, text), public.check_content_daily() from public, anon, authenticated;

update public.content_daily set scripts = jsonb_build_array(script) where script is not null;
alter table public.content_daily drop column script;

-- ---------------------------------------------------------------- the example, with everything: the app's own words, still a draft
-- One that was edited or published in the meantime is left alone.
insert into public.content_daily (day, quests, passage, scripts, goals, status) values ('2027-01-04',
  '[{"kind": "read", "title": "Read Psalm 23"}, {"kind": "question", "title": "Answer one question"},
    {"kind": "verse", "title": "Memorize a verse"}, {"kind": "gratitude", "title": "Practice gratitude"}]',
  'PSA.23',
  '[{"quest": "read", "color": "#F6C443", "bg": "#FFEFC4", "done": ["{passage}, done", "He leads, you follow."], "steps": [{"type": "cards", "title": "Listen", "sub": "Three short pieces. Read slowly.", "say": "Read slowly. I will walk with you, baa.", "mood": "curious", "cards": "passage"}, {"type": "pick", "key": "line", "title": "Which line is for you today?", "sub": "No wrong answers. Pick what spoke to you.", "say": "Which words stayed with you?", "mood": "thinking", "opts": "lines"}, {"type": "hold", "title": "Say it back to Him", "sub": "“{line|He restoreth my soul.}”", "label": "Hold to pray", "go": "Amen", "say": "Hold the circle and pray that line.", "mood": "sleepy"}]},
    {"quest": "question", "color": "#6FA8DC", "bg": "#DCEBFA", "done": ["Question answered", "You are the sheep he went looking for."], "steps": [{"type": "pick", "ok": 1, "title": "A shepherd has 100 sheep and loses one. What does he do?", "sub": "From Luke 15.", "say": "I think I know this one, baa.", "mood": "curious", "opts": ["Forgets about it", "Leaves the 99 and goes to find it", "Waits for it to come back"], "yes": "Yes! He goes after the one.", "no": "Not quite. He goes looking."}, {"type": "cards", "title": "Why it matters", "say": "That is you. And me. Found.", "mood": "proud", "cards": ["LUK.15.5-6"]}]},
    {"quest": "verse", "color": "#6C7BD9", "bg": "#DDE1F8", "done": ["Verse learned", "Say it again tonight and it will stay."], "steps": [{"type": "cards", "title": "Read it twice", "sub": "Say it softly.", "say": "Short and strong. Read it twice.", "mood": "curious", "cards": ["PSA.23.1"], "big": true}, {"type": "fill", "title": "Fill in the missing words", "sub": "Tap the right word.", "say": "Which words are missing?", "mood": "thinking", "ref": "PSA.23.1", "blanks": ["shepherd", "shall", "want"], "bank": ["want", "king", "shepherd", "will", "shall", "need"]}, {"type": "confirm", "title": "Say it from memory", "ref": "PSA.23.1", "note": "Say it out loud once.", "go": "I said it", "say": "You can do it. No peeking, baa!", "mood": "determined"}]},
    {"quest": "gratitude", "color": "#7DB8E8", "bg": "#D5ECFA", "done": ["Gratitude shared", "Three thank-yous. Heard."], "steps": [{"type": "multi", "key": "things", "n": 3, "title": "What are you thankful for?", "sub": "Pick three.", "say": "Look around. What is good today?", "mood": "curious", "opts": ["Family", "Friends", "Food", "Sunshine", "Home", "Music", "A good book", "Rest"]}, {"type": "hold", "title": "Thank Him", "sub": "{things|three things}", "label": "Hold to thank", "go": "Amen", "say": "Hold the circle and say thank you.", "mood": "sleepy"}]}]',
  '{"pray": {"title": "Pray for a friend", "tag": "Midday · 1 min", "session": {"color": "#F29A4A", "bg": "#FFE3C4", "done": ["Prayer sent", "{who|Your friend} will see it in the Circle tonight."], "steps": [{"type": "pick", "key": "who", "title": "Who are you praying for?", "sub": "Someone who could use it today.", "say": "Who is on your heart today?", "mood": "curious", "opts": "friends"}, {"type": "pick", "key": "ask", "title": "What will you ask for?", "sub": "For {who|your friend}.", "say": "Simple is good. One thing.", "mood": "thinking", "opts": ["Peace", "Strength", "Wisdom", "Joy"]}, {"type": "hold", "title": "Hold and pray for {who|your friend}", "sub": "Ask for {ask:lower|peace}. One minute is plenty.", "label": "Hold to pray", "go": "Amen", "say": "Close your eyes. I will keep watch.", "mood": "sleepy"}]}},
    "love": {"title": "Show love to someone", "tag": "Evening · anything counts", "session": {"color": "#6C7BD9", "bg": "#DDE1F8", "done": ["Love shown", "Small love counts. Thank you for showing it."], "steps": [{"type": "pick", "key": "act", "title": "How will you show love today?", "sub": "Anything counts. Pick one.", "say": "Love is small and doable, baa.", "mood": "encouraging", "opts": ["Send an encouraging message", "Help with something", "Share a meal or a treat", "Give someone my full attention"]}, {"type": "confirm", "title": "Go and do it", "body": "{act|Show love}.", "note": "Take your time. I will wait here.", "go": "I did it", "later": "Remind me later", "say": "Off you go! Come back when you are done.", "mood": "determined"}, {"type": "pick", "key": "feel", "title": "How did it feel?", "sub": "Noticing it helps it grow.", "say": "Tell me about it!", "mood": "happy", "opts": ["Warm", "Peaceful", "Joyful", "Hard but good"]}]}}}', 'draft')
on conflict (day) do update set scripts = excluded.scripts, goals = excluded.goals
  where content_daily.status = 'draft' and content_daily.goals is null and content_daily.quests = excluded.quests
    and content_daily.passage = excluded.passage and content_daily.scripts = jsonb_build_array(excluded.scripts -> 1);
