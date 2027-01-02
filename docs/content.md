# Planning content

Everything below is a row in Supabase. Open **Table Editor**, pick the table, **Insert row**, save. No app update is needed.

- **`status`**: a `draft` is yours alone. Players get a row once it is `published` and due.
- **A mistake is refused** when you save, with the reason. (Only the app can check that verses and `blanks` exist in the KJV. If
  they do not, it plays its own session for that one.)
- **Phones keep a copy** for days without a connection, so publish at least a day early.

| What           | Table                                | Players get it               | Nothing planned                             |
| -------------- | ------------------------------------ | ---------------------------- | ------------------------------------------- |
| Quests         | `content_daily`                      | on its `day` and the next    | what the player had longest ago             |
| Today's goals  | `goals` in the same row              | with the quests              | the app's own words                         |
| Weekly quests  | `content_weekly`                     | Sunday 18:00 to Sunday 18:00 | the app's own, 4 weeks in turn              |
| Seasons        | `seasons`                            | from `starts` to `ends`      | "The next season is on its way"             |
| Circle studies | `studies`, then `study_days`         | at once, or from `from_date` | the next study, or the one read longest ago |
| Reading plans  | `reading_plans`, `reading_plan_days` | at once                      | the four the app came with                  |

The pasture's story stays in the app: its chapters are tied to drawings and prices.

## A month is one JSON file

`docs/content-example.json` is a whole one, with one day, week, season, study and plan. Copy it to `supabase/content/2027-03.json`, then:

1. `pnpm content:check supabase/content/2027-03.json` names every problem in words. Correct them until there are none.
2. `pnpm content:sql supabase/content/2027-03.json` writes two files next to it. `2027-03.sql` saves all of it as drafts: paste it in
   **SQL Editor**, **Run**. Run again, drafts get the file's words, and what is published stays as it is.
   SQL of your own that must run first goes in `2027-03.before.sql`: `2027-03.sql` begins with it.
3. Read it once more in the Table Editor, then run `2027-03.publish.sql`. Published late, a day counts for what is left of it, and a
   season counts the days since its start.
4. **Another text for one day**, published or not: change it in the file, then
   `pnpm content:sql supabase/content/2027-03.json --swap 2027-03-11` and run `2027-03.swap-2027-03-11.sql`. Phones have it within a day.

```
{ "month": "2027-03",          a day for each date, a week for each Sunday
  "from": "2027-03-10",        only if it does not begin on the 1st
  "days": [ … ], "weeks": [ … ], "season": { … }, "studies": [ … ], "plans": [ … ] }      the last three only if there are any
```

| Part   | Fields                                                                                                                                                                |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| day    | `day`, `kind`, `theme` (24 characters, like `quiet`), `passage` (a chapter, `PSA.131`), `quests`, `scripts`, `goals`                                                  |
| week   | `week` (a Sunday), `quests`                                                                                                                                           |
| season | `id`, `title` (36), `starts`, `ends` (`2027-03-01T05:00:00Z`), `look`, `rewards`, `levels`                                                                            |
| study  | `slug`, `title` (36), `description` (120), `position`, `from_date`, `days`: each `title` (60), `passage` (`PSA.23` or `PSA.23.1-6`), `read_minutes`, `question` (200) |
| plan   | `id`, `title` (20), `icon`, `minutes`, `blurb` (80), `position`, `days`: `["RUT.1", "MAT.5.1-26"]`                                                                    |

**The lesson** of a day is the session of its `question` quest, and `kind` is the word on that card: `Word`, `Meet God`, `Story`,
`Wisdom`, `Prayer`, `Practice` or `Question`. A `Meet God` lesson has a `letter` or `still`, and a `write` after it. `question` and
`verse` need a session each day. `read` has the app's own steps for the chapter, and the title `Read Psalm 131`; `gratitude` has the
app's own too. Write another one if you like.

**Nothing twice**, in the file, in the other months in `supabase/content`, or in what the app came with: a passage, a verse (again on the
same day is fine), a question (the title of a `pick`, `multi` or `write`, the text of a `truth`, the question of a study), a title, a story
page, a line of a letter, a `do`. No `kind` two days in a row, at least 4 in a week, and no `theme` more than twice in 7 days.

## The steps

A session has 1 to 8. Every step has `title` (60 characters), `say` (80: the sheep's line) and `mood`, and may have `sub` (90). Scripture is
always a ref, like `PSA.23.1-2`: the app shows the King James text, so never type it yourself. `mood` is `idle`, `happy`, `excited`,
`celebrate`, `sad`, `sleepy`, `surprised`, `determined`, `proud`, `peek`, `jump`, `thinking`, `curious` or `encouraging`.

| Type      | What the player does            | Its fields, with the most characters of each                                                                         |
| --------- | ------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `cards`   | reads Scripture                 | `cards`: refs, or `"passage"`; `big` for one short verse                                                             |
| `pick`    | picks one                       | `opts` (2 or more, 60) and `key` (20); as a quiz `ok` (from 0), `yes` (80), `no` (80), `why` (160)                   |
| `multi`   | picks `n`                       | `key`, `n`, `opts` (28)                                                                                              |
| `hold`    | holds the ring to pray          | `label` (16), `go` (16)                                                                                              |
| `fill`    | fills in the missing words      | `ref`, `blanks` in their order, `bank` (16) with every blank in it                                                   |
| `confirm` | says it, or does it             | `body` (160) or `ref`; `note` (80), `go` (16), `later` (24)                                                          |
| `story`   | taps through a story            | `pages`: 2 to 6 (240)                                                                                                |
| `letter`  | reads a prayer written to God   | `lines`: 2 to 8 (140). `Make it mine` begins the player's own with the first line                                    |
| `still`   | is quiet, with one line to read | `ref` (200 characters of Scripture), `seconds`: 30, 60 or 120                                                        |
| `order`   | puts them in order              | `items`: 3 to 5 (60), in the right order: the app mixes them; `yes` (80)                                             |
| `match`   | finds the pairs                 | `pairs`: 3 or 4 `["left", "right"]` (32), `yes` (80)                                                                 |
| `truth`   | True or Not quite               | `text` (120), `ok`: `true` or `false`, `yes` (80), `no` (80), `why` (160), `ref`                                     |
| `scale`   | picks one of five faces         | nothing more. The journal keeps it                                                                                   |
| `do`      | does one small thing today      | `body` (120), `note` (80). `I did it` or `Remind me tonight`                                                         |
| `write`   | writes a few words, or skips    | `key` (20), `starters`: up to 3 (32), `fields`: 1 to 3 short answers, `kind`, `ref`, `private`. The journal keeps it |

`kind` of a `write` is what the journal files it under: `gratitude`, `prayer`, `reflection`, `answer` (if you leave it out) or `journal`. A
`pick` that is not a quiz may have `"sayWhy": true`: an optional line of the player's own.

## Quests and Today's goals: `content_daily`

`day` is `2027-01-11`. `passage` is the chapter of the `read` quest, like `PSA.23` or `1JN.4` (empty: Luke 2). `quests` has all four
kinds, once each, in the order of the cards; titles have 36 characters:

```json
[
  { "kind": "read", "title": "Read Psalm 23" },
  { "kind": "question", "title": "Answer one question" },
  { "kind": "verse", "title": "Memorize a verse" },
  { "kind": "gratitude", "title": "Practice gratitude" }
]
```

`scripts`: empty, or up to 4 sessions, each for another `quest`, with 1 to 8 steps.

<!-- prettier-ignore -->
```json
[{ "quest": "question", "color": "#6FA8DC", "bg": "#DCEBFA", "done": ["Question answered", "He went looking for you."],
   "steps": [
     { "type": "pick", "title": "A shepherd loses one sheep of 100. What does he do?", "sub": "From Luke 15.",
       "say": "I think I know this one, baa.", "mood": "curious", "opts": ["Forgets about it", "Goes to find it", "Waits"],
       "ok": 1, "yes": "Yes! He goes after the one.", "no": "Not quite. He goes looking." },
     { "type": "cards", "title": "Why it matters", "say": "That is you. And me.", "mood": "proud", "cards": ["LUK.15.5-6"] }] }]
```

`goals`: empty, or new words for `pray` and `love` (title 36 characters, tag 28), with a `session` made like the ones above, without
`quest`, if you like. `read` follows the plan or the circle's study.

<!-- prettier-ignore -->
```json
{ "pray": { "title": "Pray for a friend", "tag": "Midday · 1 min" },
  "love": { "title": "Show love to someone", "tag": "Evening · anything counts" } }
```

One of each step that the app has since 2027:

<!-- prettier-ignore -->
```json
[{ "type": "story", "title": "The night by the sea", "say": "Hold on to my wool.", "mood": "surprised",
   "pages": ["The sea was in front of them. The army was behind them. Nobody could see a way.", "Then the wind blew all night, and in the morning there was a road."] },
 { "type": "letter", "title": "A letter to God", "sub": "Read it slowly.", "say": "You can make it yours.", "mood": "thinking",
   "lines": ["Dear God,", "I came in a hurry, and You were not in one.", "Thank You for waiting for me."] },
 { "type": "still", "title": "Be quiet with God", "say": "I will sit here with you.", "mood": "sleepy", "ref": "PSA.46.10", "seconds": 60 },
 { "type": "order", "title": "What came first?", "say": "One at a time, baa.", "mood": "curious",
   "items": ["God sends Moses to Pharaoh", "The sea opens", "The people sing"], "yes": "That is how it went!" },
 { "type": "match", "title": "Who did what?", "say": "I know two of these.", "mood": "curious",
   "pairs": [["Noah", "built an ark"], ["David", "kept sheep"], ["Ruth", "stayed"]], "yes": "All of them!" },
 { "type": "truth", "title": "True, or not quite?", "say": "Think about it first.", "mood": "thinking",
   "text": "God was in the earthquake when He spoke to Elijah.", "ok": false, "yes": "Yes, it was much quieter.", "no": "Almost. It was quieter.",
   "why": "After the wind, the earthquake and the fire came a small voice.", "ref": "1KI.19.12" },
 { "type": "scale", "title": "How full is your cup today?", "sub": "Only you see it.", "say": "Full or empty, I am here.", "mood": "curious" },
 { "type": "do", "title": "One small thing", "body": "Send a friend one kind sentence.", "say": "Off you go!", "mood": "encouraging" },
 { "type": "write", "key": "today", "title": "What did you notice?", "sub": "A few words are plenty.", "say": "Tell Him. I will wait.", "mood": "happy",
   "starters": ["Today I noticed…", "I am thankful for…"], "private": true }]
```

A phone whose app is too old for one of these steps never gets that day's row: it goes on with the row of the day before, or plays the app's own set.

## Weekly quests: `content_weekly`

`week` is a Sunday, `2027-01-17`. `quests` has three kinds with a `target` of 1 to 7 days: `read-word`, `pray`, `gratitude`, `verse`,
`question`, `circle-fire`. Alone or without a circle, a player gets another kind in place of the fire.

<!-- prettier-ignore -->
```json
[{ "kind": "read-word", "target": 5, "title": "Read the Word 5 days" },
 { "kind": "pray", "target": 3, "title": "Pray 3 times" },
 { "kind": "circle-fire", "target": 5, "title": "Light the Circle fire 5 nights" }]
```

## A season: `seasons`

One at a time, also among drafts. A player walks one stop a day. `rewards` has one for each stop; `levels` are the goals of everyone
together. A reward the app has no picture of is refused, with the list of those it has. Who already owns a thing to wear gets 100 coins in its place. `look` is `night` or `meadow`. Once players are
on the road, change only a goal's `need`, or add a goal at the end.

```sql
insert into seasons (id, title, starts, ends, stops, look, rewards, levels) values
  ('spring-2027', 'Spring', '2027-03-01 05:00+00', '2027-03-15 05:00+00', 3, 'meadow',
  '[{"coins": 20}, {"rich": 3}, {"wear": "hat:straw"}]', '[{"need": 100, "gift": {"coins": 50}}]');
```

## A circle study: `studies`, then `study_days`

`position`: the lowest comes first, and a new circle begins with it. `from_date`: not before that day. It can be published once it has
all its days. Taken back, it stays with the circles that are reading it.

```sql
insert into studies (slug, title, description, total_days, position) values ('kindness', 'Kindness', 'Two days about being kind.', 2, 5);
insert into study_days (study_id, day_number, title, book_id, chapter, verse_start, verse_end, read_minutes, question)
select id, d.* from studies, (values (1, 'The Neighbor', 'LUK', 10, 30, 37, 3, 'Who was kind to you this week?'),
  (2, 'One Another', 'EPH', 4, 31, 32, 2, 'Who could use a kind word today?')) d where slug = 'kindness';
```

## A reading plan: `reading_plans`, then `reading_plan_days`

`icon` is `spark`, `book`, `pray` or `heart`, and gives the card its colors. Title 20 characters, `blurb` 80. Add `verse_start` and
`verse_end` for part of a chapter. Once somebody has begun it, it can be renamed, but its days stay.

```sql
insert into reading_plans (id, title, icon, minutes, blurb, position) values ('ruth-2', 'The Story of Ruth', 'heart', 4, 'A short story about staying.', 5);
insert into reading_plan_days (plan_id, day_number, book_id, chapter) values ('ruth-2', 1, 'RUT', 1), ('ruth-2', 2, 'RUT', 2);
```
