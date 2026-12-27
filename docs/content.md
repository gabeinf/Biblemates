# Planning quests

Two tables in Supabase hold the quests: **`content_daily`** (one row a day) and **`content_weekly`** (one row a week).
Open **Table Editor**, pick the table, choose **Insert row**, fill it in and save. There is one example of each, as a draft.

- **`status`**: a `draft` is yours alone. Players get a row once it is `published`, at most 7 days ahead, so publish at least
  a day early: phones that go offline keep the next days.
- **No row** for a day or week? The app shows one of its own sets (7 days, 4 weeks, in turn). Nothing is ever empty.
- **A mistake is refused** when you save, with the reason. The one thing only the app can check is Bible words: if verses or
  `blanks` do not exist in the KJV, the app plays its own session for that quest instead.
- Change a published row before its day if you can. Seeds are not set here: every quest gives what it always gives.

## A day

| Column    | Value                                                                                                                                  |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `day`     | `2027-01-04`. The quests change at midnight, on each player's own clock.                                                               |
| `quests`  | All four kinds, once each, in the order of the cards: `read`, `question`, `verse`, `gratitude`. You choose the titles (36 characters). |
| `passage` | The chapter of the `read` quest: `PSA.23`, `LUK.15`, `1JN.4`. Empty: Luke 2.                                                           |
| `script`  | Empty, or the steps of one quest's session (below). The other three keep the app's own.                                                |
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

`script`, to copy. `quest` says whose session it is. This one is the app's own question:

```json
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
```

1 to 6 steps. `ok` is the right answer, counted from 0. The other step types (`multi`, `hold`, `fill`, `confirm`) are in
`apps/mobile/src/data/sessions/scripts.json`; copy one from there.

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
