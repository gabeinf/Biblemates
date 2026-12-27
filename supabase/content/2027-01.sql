-- January 2027, "New Beginnings": seven rows of two days, two weeks, a circle study and a season. All of it as drafts, to edit and
-- publish: docs/content.md. Run it in the SQL Editor after migration 20261228150000. Running it again changes nothing you have
-- edited or published.

-- The examples that came with the app make room, unless they were edited or published.
delete from content_daily where day = '2027-01-04' and status = 'draft' and md5(concat(quests, passage, scripts, goals)) = '4d59d06a681ce45c6249e6d6f00fe2c5';
delete from content_weekly where week = '2027-01-03' and status = 'draft'
  and quests = '[{"kind": "read-word", "target": 5, "title": "Read the Word 5 days"}, {"kind": "pray", "target": 3, "title": "Pray 3 times"},
    {"kind": "circle-fire", "target": 5, "title": "Light the Circle fire 5 nights"}]';

insert into content_daily (day, passage, quests, scripts, goals) values
  ('2027-01-04', 'PSA.1',
    '[{"kind": "read", "title": "Read Psalm 1"},
    {"kind": "question", "title": "Answer one question"},
    {"kind": "verse", "title": "Memorize Genesis 1:1"},
    {"kind": "gratitude", "title": "Practice gratitude"}]',
    '[{"quest": "question", "color": "#6FA8DC", "bg": "#DCEBFA", "done": ["Question answered", "Every new day starts with light."], "steps": [{"type": "pick", "title": "What came on the very first day?", "sub": "From Genesis 1.", "say": "How did it all begin?", "mood": "curious", "opts": ["Light", "The sea", "The animals"], "ok": 0, "yes": "Yes! Then there was a morning.", "no": "Not quite. It was still dark."}, {"type": "cards", "title": "The first day", "say": "Read it with me, baa.", "mood": "happy", "cards": ["GEN.1.3-4"]}]},
    {"quest": "verse", "color": "#6C7BD9", "bg": "#DDE1F8", "done": ["Verse learned", "Say it again tonight and it will stay."], "steps": [{"type": "cards", "title": "Read it twice", "sub": "Say it softly.", "say": "The very first words of the Bible!", "mood": "curious", "cards": ["GEN.1.1"], "big": true}, {"type": "confirm", "title": "Say it from memory", "ref": "GEN.1.1", "note": "Say it out loud once.", "go": "I said it", "say": "You can do it. No peeking, baa!", "mood": "determined"}]}]',
    '{"pray": {"title": "Pray for someone starting over", "tag": "Midday · 1 min"}, "love": {"title": "Wish someone a good new year", "tag": "Evening · anything counts"}}'),
  ('2027-01-06', 'PSA.98',
    '[{"kind": "question", "title": "Answer one question"},
    {"kind": "read", "title": "Read Psalm 98"},
    {"kind": "gratitude", "title": "Practice gratitude"},
    {"kind": "verse", "title": "Memorize Psalm 118:24"}]',
    '[{"quest": "question", "color": "#6FA8DC", "bg": "#DCEBFA", "done": ["Question answered", "God remembers what He promises."], "steps": [{"type": "pick", "title": "What did God put in the clouds after the flood?", "sub": "From Genesis 9.", "say": "I like this story, baa.", "mood": "curious", "opts": ["A star", "A rainbow", "A dove"], "ok": 1, "yes": "Yes! A sign of His promise.", "no": "Not quite. It has many colors."}, {"type": "cards", "title": "The sign", "say": "Read it with me, baa.", "mood": "happy", "cards": ["GEN.9.13"]}]},
    {"quest": "verse", "color": "#6C7BD9", "bg": "#DDE1F8", "done": ["Verse learned", "Say it again tonight and it will stay."], "steps": [{"type": "cards", "title": "Read it twice", "sub": "Say it softly.", "say": "A good one for the morning.", "mood": "curious", "cards": ["PSA.118.24"], "big": true}, {"type": "confirm", "title": "Say it from memory", "ref": "PSA.118.24", "note": "Say it out loud once.", "go": "I said it", "say": "You can do it. No peeking, baa!", "mood": "determined"}]}]',
    null),
  ('2027-01-08', 'PSA.30',
    '[{"kind": "verse", "title": "Memorize Lamentations 3:23"},
    {"kind": "gratitude", "title": "Practice gratitude"},
    {"kind": "read", "title": "Read Psalm 30"},
    {"kind": "question", "title": "Answer one question"}]',
    '[{"quest": "question", "color": "#6FA8DC", "bg": "#DCEBFA", "done": ["Question answered", "Jesus looked up and called him by name."], "steps": [{"type": "pick", "title": "How did Zacchaeus get to see Jesus?", "sub": "From Luke 19.", "say": "So many people in the way!", "mood": "curious", "opts": ["He pushed to the front", "He went home", "He climbed a tree"], "ok": 2, "yes": "Yes! He was small, so he went up.", "no": "Not quite. He went up high."}, {"type": "cards", "title": "Up in the tree", "say": "Read it with me, baa.", "mood": "happy", "cards": ["LUK.19.3-4"]}]},
    {"quest": "verse", "color": "#6C7BD9", "bg": "#DDE1F8", "done": ["Verse learned", "Say it again tonight and it will stay."], "steps": [{"type": "cards", "title": "Read it twice", "sub": "Say it softly.", "say": "Short, and new every morning.", "mood": "curious", "cards": ["LAM.3.23"], "big": true}, {"type": "confirm", "title": "Say it from memory", "ref": "LAM.3.23", "note": "Say it out loud once.", "go": "I said it", "say": "You can do it. No peeking, baa!", "mood": "determined"}]}]',
    null),
  ('2027-01-10', 'PSA.121',
    '[{"kind": "gratitude", "title": "Practice gratitude"},
    {"kind": "verse", "title": "Memorize Psalm 121:2"},
    {"kind": "question", "title": "Answer one question"},
    {"kind": "read", "title": "Read Psalm 121"}]',
    '[{"quest": "question", "color": "#6FA8DC", "bg": "#DCEBFA", "done": ["Question answered", "A new start can be one small step."], "steps": [{"type": "pick", "title": "What did the fishermen do when Jesus called?", "sub": "From Matthew 4.", "say": "Would you have gone?", "mood": "curious", "opts": ["They left their nets and went with Him", "They asked Him to wait", "They hid in the boat"], "ok": 0, "yes": "Yes! They went at once.", "no": "Not quite. They went with Him."}, {"type": "cards", "title": "By the sea", "say": "Read it with me, baa.", "mood": "happy", "cards": ["MAT.4.19-20"]}]},
    {"quest": "verse", "color": "#6C7BD9", "bg": "#DDE1F8", "done": ["Verse learned", "Say it again tonight and it will stay."], "steps": [{"type": "cards", "title": "Read it twice", "sub": "Say it softly.", "say": "Look up, and say it slowly.", "mood": "curious", "cards": ["PSA.121.2"], "big": true}, {"type": "confirm", "title": "Say it from memory", "ref": "PSA.121.2", "note": "Say it out loud once.", "go": "I said it", "say": "You can do it. No peeking, baa!", "mood": "determined"}]}]',
    '{"pray": {"title": "Pray for your family", "tag": "Midday · 1 min"}, "love": {"title": "Help someone at home", "tag": "Evening · anything counts"}}'),
  ('2027-01-12', 'PSA.51',
    '[{"kind": "read", "title": "Read Psalm 51"},
    {"kind": "verse", "title": "Memorize Psalm 51:10"},
    {"kind": "question", "title": "Answer one question"},
    {"kind": "gratitude", "title": "Practice gratitude"}]',
    '[{"quest": "question", "color": "#6FA8DC", "bg": "#DCEBFA", "done": ["Question answered", "You can ask for that too."], "steps": [{"type": "pick", "title": "What does David ask God for?", "sub": "From Psalm 51.", "say": "David was sorry, and he said so.", "mood": "curious", "opts": ["A bigger house", "A clean heart", "A long road"], "ok": 1, "yes": "Yes! A fresh start inside.", "no": "Not quite. It is something inside him."}, {"type": "cards", "title": "What he asked", "say": "Read it with me, baa.", "mood": "happy", "cards": ["PSA.51.10"]}]},
    {"quest": "verse", "color": "#6C7BD9", "bg": "#DDE1F8", "done": ["Verse learned", "Say it again tonight and it will stay."], "steps": [{"type": "cards", "title": "Read it twice", "sub": "Say it softly.", "say": "This one is a prayer.", "mood": "curious", "cards": ["PSA.51.10"], "big": true}, {"type": "confirm", "title": "Say it from memory", "ref": "PSA.51.10", "note": "Say it out loud once.", "go": "I said it", "say": "You can do it. No peeking, baa!", "mood": "determined"}]}]',
    null),
  ('2027-01-14', 'PHP.4',
    '[{"kind": "question", "title": "Answer one question"},
    {"kind": "gratitude", "title": "Practice gratitude"},
    {"kind": "read", "title": "Read Philippians 4"},
    {"kind": "verse", "title": "Memorize Philippians 4:13"}]',
    '[{"quest": "question", "color": "#6FA8DC", "bg": "#DCEBFA", "done": ["Question answered", "He saw him from far away."], "steps": [{"type": "pick", "title": "What did the father do when his son came home?", "sub": "From Luke 15.", "say": "He had been away so long.", "mood": "curious", "opts": ["He closed the door", "He sent a servant", "He ran to meet him"], "ok": 2, "yes": "Yes! He ran.", "no": "Not quite. He could not wait."}, {"type": "cards", "title": "Coming home", "say": "Read it with me, baa.", "mood": "happy", "cards": ["LUK.15.20"]}]},
    {"quest": "verse", "color": "#6C7BD9", "bg": "#DDE1F8", "done": ["Verse learned", "Say it again tonight and it will stay."], "steps": [{"type": "cards", "title": "Read it twice", "sub": "Say it softly.", "say": "Strong words. Say them slowly.", "mood": "curious", "cards": ["PHP.4.13"], "big": true}, {"type": "confirm", "title": "Say it from memory", "ref": "PHP.4.13", "note": "Say it out loud once.", "go": "I said it", "say": "You can do it. No peeking, baa!", "mood": "determined"}]}]',
    null),
  ('2027-01-16', '2CO.5',
    '[{"kind": "verse", "title": "Memorize 2 Corinthians 5:17"},
    {"kind": "read", "title": "Read 2 Corinthians 5"},
    {"kind": "gratitude", "title": "Practice gratitude"},
    {"kind": "question", "title": "Answer one question"}]',
    '[{"quest": "question", "color": "#6FA8DC", "bg": "#DCEBFA", "done": ["Question answered", "He told everyone about it."], "steps": [{"type": "pick", "title": "What did Jesus do for the man who could not see?", "sub": "From John 9.", "say": "What would you look at first?", "mood": "curious", "opts": ["He gave him his sight", "He gave him money", "He gave him a coat"], "ok": 0, "yes": "Yes! Everything looked new.", "no": "Not quite. It was much better."}, {"type": "cards", "title": "He could see", "say": "Read it with me, baa.", "mood": "happy", "cards": ["JHN.9.6-7"]}]},
    {"quest": "verse", "color": "#6C7BD9", "bg": "#DDE1F8", "done": ["Verse learned", "Say it again tonight and it will stay."], "steps": [{"type": "cards", "title": "Read it twice", "sub": "Say it softly.", "say": "Something new begins here.", "mood": "curious", "cards": ["2CO.5.17"], "big": true}, {"type": "confirm", "title": "Say it from memory", "ref": "2CO.5.17", "note": "Say it out loud once.", "go": "I said it", "say": "You can do it. No peeking, baa!", "mood": "determined"}]}]',
    '{"pray": {"title": "Pray for a friend", "tag": "Midday · 1 min"}, "love": {"title": "Thank someone who helped you", "tag": "Evening · anything counts"}}')
on conflict do nothing;

insert into content_weekly (week, quests) values
  ('2027-01-03', '[{"kind": "read-word", "target": 5, "title": "Read the Word 5 days"},
    {"kind": "gratitude", "target": 4, "title": "Practice gratitude 4 days"},
    {"kind": "circle-fire", "target": 4, "title": "Light the Circle fire 4 nights"}]'),
  ('2027-01-10', '[{"kind": "pray", "target": 4, "title": "Pray 4 times"},
    {"kind": "verse", "target": 3, "title": "Memorize a verse 3 days"},
    {"kind": "circle-fire", "target": 5, "title": "Light the Circle fire 5 nights"}]')
on conflict do nothing;

insert into studies (slug, title, description, total_days, position) values
  ('new-beginnings', 'New Beginnings', 'Seven short readings about starting again with God.', 7, 4)
on conflict do nothing;
insert into study_days (study_id, day_number, title, book_id, chapter, verse_start, verse_end, read_minutes, question)
select s.id, d.* from studies s, (values
  (1, 'In the Beginning', 'GEN', 1, 1, 5, 2, 'What would you like to begin this year?'),
  (2, 'A Promise in the Clouds', 'GEN', 9, 12, 16, 2, 'Which promise do you want to remember this week?'),
  (3, 'A New Road', 'GEN', 12, 1, 5, 2, 'When did you last go somewhere without knowing how it would turn out?'),
  (4, 'New Every Morning', 'LAM', 3, 21, 26, 2, 'What was good about this morning?'),
  (5, 'Follow Me', 'MAT', 4, 18, 22, 2, 'What small step could you take today?'),
  (6, 'Welcome Home', 'LUK', 15, 17, 24, 3, 'Who made you feel welcome when you needed it?'),
  (7, 'All Things New', 'REV', 21, 1, 5, 2, 'What do you hope will be new one day?')
) d(day_number, title, book_id, chapter, verse_start, verse_end, read_minutes, question)
 where s.slug = 'new-beginnings' and not exists (select 1 from study_days where study_id = s.id)
on conflict do nothing;

-- Midnight in New York to midnight in New York, right after The Road to Bethlehem, and worth the same.
insert into seasons (id, title, starts, ends, stops, look, rewards, levels) values (
  'new-beginnings-2027', 'New Beginnings', '2027-01-04 05:00:00+00', '2027-02-01 05:00:00+00', 14, 'meadow',
  '[{"coins": 20}, {"coins": 40}, {"rich": 3}, {"coins": 60}, {"lamp": 1}, {"coins": 80}, {"wear": "neck:scarf"},
    {"coins": 100}, {"rich": 3}, {"birdbath": 1}, {"coins": 120}, {"rich": 5}, {"coins": 150}, {"wear": "hat:flowers"}]',
  '[{"need": 30, "gift": {"coins": 50}}, {"need": 100, "gift": {"rich": 5}}, {"need": 300, "gift": {"coins": 100}}]'
) on conflict (id) do nothing;
