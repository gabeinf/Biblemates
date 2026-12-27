# Planning quests and Today's goals

Two tables in Supabase hold them: **`content_daily`** (one row for two days) and **`content_weekly`** (one row a week).
Open **Table Editor**, pick the table, choose **Insert row**, fill it in and save. There is one example of each, as a draft.

- **`status`**: a `draft` is yours alone. Players get a row once it is `published`, at most 7 days ahead, so publish at least
  a day early: phones that go offline keep the next days.
- **A day's row counts for two days**, or until the next published one: rows on following days count for one day each. On the
  second day the same quests are open again and pay again.
- **No row** for a day or week? The app shows one of its own sets (7 of two days, 4 weeks, in turn). Nothing is ever empty.
- **A mistake is refused** when you save, with the reason. The one thing only the app can check is Bible words: if verses or
  `blanks` do not exist in the KJV, the app plays its own session for that one instead.
- Change a published row before its day if you can. Published late, it counts for what is left of its
  two days. Seeds are not set here: every quest gives what it always gives.

## Two weeks at once

Seven day rows and two week rows. Paste this in **SQL Editor**, change the dates, titles and chapters, and choose **Run**: they
are drafts. Then set `status` to `published` in the Table Editor. `scripts` and `goals` are empty here: add them to any row.

```sql
insert into content_daily (day, passage, quests) values
  ('2027-01-11', 'LUK.2', '[{"kind": "read", "title": "Read Luke 2"}, {"kind": "question", "title": "Answer one question"},
    {"kind": "verse", "title": "Memorize a verse"}, {"kind": "gratitude", "title": "Practice gratitude"}]'),
  ('2027-01-13', 'PSA.23', '[{"kind": "question", "title": "Answer one question"}, {"kind": "read", "title": "Read Psalm 23"},
    {"kind": "gratitude", "title": "Practice gratitude"}, {"kind": "verse", "title": "Memorize a verse"}]'),
  ('2027-01-15', 'PSA.46', '[{"kind": "verse", "title": "Memorize a verse"}, {"kind": "gratitude", "title": "Practice gratitude"},
    {"kind": "read", "title": "Read Psalm 46"}, {"kind": "question", "title": "Answer one question"}]'),
  ('2027-01-17', 'PSA.1', '[{"kind": "gratitude", "title": "Practice gratitude"}, {"kind": "verse", "title": "Memorize a verse"},
    {"kind": "question", "title": "Answer one question"}, {"kind": "read", "title": "Read Psalm 1"}]'),
  ('2027-01-19', 'PSA.100', '[{"kind": "read", "title": "Read Psalm 100"}, {"kind": "verse", "title": "Memorize a verse"},
    {"kind": "question", "title": "Answer one question"}, {"kind": "gratitude", "title": "Practice gratitude"}]'),
  ('2027-01-21', 'PSA.8', '[{"kind": "question", "title": "Answer one question"}, {"kind": "gratitude", "title": "Practice gratitude"},
    {"kind": "read", "title": "Read Psalm 8"}, {"kind": "verse", "title": "Memorize a verse"}]'),
  ('2027-01-23', 'PSA.84', '[{"kind": "verse", "title": "Memorize a verse"}, {"kind": "read", "title": "Read Psalm 84"},
    {"kind": "gratitude", "title": "Practice gratitude"}, {"kind": "question", "title": "Answer one question"}]');

insert into content_weekly (week, quests) values
  ('2027-01-10', '[{"kind": "read-word", "target": 5, "title": "Read the Word 5 days"},
    {"kind": "pray", "target": 3, "title": "Pray 3 times"},
    {"kind": "circle-fire", "target": 5, "title": "Light the Circle fire 5 nights"}]'),
  ('2027-01-17', '[{"kind": "gratitude", "target": 4, "title": "Practice gratitude 4 days"},
    {"kind": "verse", "target": 3, "title": "Memorize a verse 3 days"},
    {"kind": "circle-fire", "target": 4, "title": "Light the Circle fire 4 nights"}]');
```

## A day

| Column    | Value                                                                                                                                  |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `day`     | `2027-01-04`: that day and the next. The quests change at midnight, on each player's own clock.                                        |
| `quests`  | All four kinds, once each, in the order of the cards: `read`, `question`, `verse`, `gratitude`. You choose the titles (36 characters). |
| `passage` | The chapter of the `read` quest: `PSA.23`, `LUK.15`, `1JN.4`. Empty: Luke 2.                                                           |
| `scripts` | Empty, or a list of up to 4 sessions (below), each for another quest. A quest without one keeps the app's own.                         |
| `goals`   | Empty, or new words for `pray` and `love` on Today (below). `read` follows the circle's study.                                         |
| `status`  | `draft` or `published`                                                                                                                 |

`quests`, to copy:

```json
[
  { "kind": "read", "title": "Read Psalm 23" },
  { "kind": "question", "title": "Answer one question" },
  { "kind": "verse", "title": "Memorize a verse" },
  { "kind": "gratitude", "title": "Practice gratitude" }
]
```

`scripts`, to copy. `quest` says whose session it is. This one is the app's own question:

```json
[
  {
    "quest": "question",
    "color": "#6FA8DC",
    "bg": "#DCEBFA",
    "done": ["Question answered", "You are the sheep he went looking for."],
    "steps": [
      {
        "type": "pick",
        "title": "A shepherd has 100 sheep and loses one. What does he do?",
        "sub": "From Luke 15.",
        "say": "I think I know this one, baa.",
        "mood": "curious",
        "opts": [
          "Forgets about it",
          "Leaves the 99 and goes to find it",
          "Waits for it to come back"
        ],
        "ok": 1,
        "yes": "Yes! He goes after the one.",
        "no": "Not quite. He goes looking."
      },
      {
        "type": "cards",
        "title": "Why it matters",
        "say": "That is you. And me. Found.",
        "mood": "proud",
        "cards": ["LUK.15.5-6"]
      }
    ]
  }
]
```

1 to 6 steps. `ok` is the right answer, counted from 0. The other step types (`multi`, `hold`, `fill`, `confirm`) are in
`apps/mobile/src/data/sessions/scripts.json`; copy one from there, or from the example row, which has all of them.

`goals`, to copy: a title (36 characters), a tag (28), and a `session` if you like, made like the ones above but without `quest`.
Leave out `pray` or `love` to keep the app's own.

```json
{
  "pray": { "title": "Pray for a friend", "tag": "Midday · 1 min" },
  "love": {
    "title": "Show love to someone",
    "tag": "Evening · anything counts",
    "session": {
      "color": "#6C7BD9",
      "bg": "#DDE1F8",
      "done": ["Love shown", "Small love counts. Thank you for showing it."],
      "steps": [
        {
          "type": "confirm",
          "title": "Go and do it",
          "body": "Show love.",
          "go": "I did it",
          "say": "Off you go! Come back when you are done.",
          "mood": "determined"
        }
      ]
    }
  }
}
```

## A week

| Column   | Value                                                                               |
| -------- | ----------------------------------------------------------------------------------- |
| `week`   | The **Sunday** it begins, `2027-01-03`. It runs from that Sunday 18:00 to the next. |
| `quests` | Three different kinds, each with a title and a `target` of 1 to 7 days.             |
| `status` | `draft` or `published`                                                              |

Kinds: `read-word` (days with a chapter read), `pray`, `gratitude`, `verse`, `question` (days with that quest done), and
`circle-fire` (nights the player lit the fire). Without a circle of two or more, a player gets another kind in place of the fire.

`quests`, to copy:

```json
[
  { "kind": "read-word", "target": 5, "title": "Read the Word 5 days" },
  { "kind": "pray", "target": 3, "title": "Pray 3 times" },
  { "kind": "circle-fire", "target": 5, "title": "Light the Circle fire 5 nights" }
]
```
