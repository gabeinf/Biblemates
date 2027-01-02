# Planning content

Everything below is a row in Supabase. Open **Table Editor**, pick the table, **Insert row**, save. No app update is needed.

- **`status`**: a `draft` is yours alone. Players get a row once it is `published` and due.
- **A mistake is refused** when you save, with the reason. (Only the app can check that verses and `blanks` exist in the KJV. If
  they do not, it plays its own session for that one.)
- **Phones keep a copy** for days without a connection, so publish at least a day early.

| What           | Table                                | Players get it               | Nothing planned                          |
| -------------- | ------------------------------------ | ---------------------------- | ---------------------------------------- |
| Quests         | `content_daily`                      | on its `day` and the next    | the app's own, 7 sets of two days        |
| Today's goals  | `goals` in the same row              | with the quests              | the app's own words                      |
| Weekly quests  | `content_weekly`                     | Sunday 18:00 to Sunday 18:00 | the app's own, 4 weeks in turn           |
| Seasons        | `seasons`                            | from `starts` to `ends`      | "The next season is on its way"          |
| Circle studies | `studies`, then `study_days`         | at once, or from `from_date` | circles repeat the oldest they have read |
| Reading plans  | `reading_plans`, `reading_plan_days` | at once                      | the four the app came with               |

The pasture's story stays in the app: its chapters are tied to drawings and prices.

## A month, in this order

`supabase/content/2027-01.sql` is January 2027, ready to edit: paste it in **SQL Editor** and choose **Run**. For the next month, copy
the file and change dates, ids and words.

1. **Season**, a week before it starts: that is when "{title} starts in 3 days" begins to show.
2. **Weeks**: 4 or 5 rows, one for each Sunday.
3. **Days**: 15 rows, every second day. A gap is filled by the app's own.
4. **Study**: one. A circle's owner picks it, or it comes up when the circle has read the ones before it.
5. **Plan**: only if you want one. Four are always there.
6. Read it all once more, then set `status` to `published`. Published late, a day counts for what is left of it, and a season counts
   the days since its start.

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

`scripts`: empty, or up to 4 sessions, each for another `quest`, with 1 to 6 steps. `ok` is the right answer, counted from 0. The
other step types (`multi`, `hold`, `fill`, `confirm`, `write`) are in `apps/mobile/src/data/sessions/scripts.json`.

`write` asks for an answer in the player's own words, which only they ever see (their Activity log); it can always be skipped.
`starters` (up to 3) fill in the beginning, `fields` (1 to 3) asks for several short things, `kind` is `gratitude`, `prayer`,
`reflection`, `answer` (the default) or `journal`, and `ref` ties it to a verse. A `pick` that is not a quiz can add `"sayWhy": true`.
A build without `write` plays its own session for a row that has one.

```jsonc
{
  "type": "write",
  "key": "thanks",
  "title": "What are you thankful for?",
  "sub": "One is enough.",
  "say": "Tell me one good thing.",
  "mood": "curious",
  "starters": ["I am thankful for…", "Today I noticed…"],
  "kind": "gratitude",
  "private": true
}
```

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
