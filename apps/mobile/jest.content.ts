import type { ContentRows } from './src/lib/content'
import { dayKey, weekKey } from './src/lib/quests'

/** The first evergreen day and week as rows for `now`, for tests that run on the real date. */
export const classicContent = (now = new Date()): ContentRows => ({
  daily: [
    {
      day: dayKey(now),
      quests: [
        { kind: 'read', title: 'Read Luke 2' },
        { kind: 'question', title: 'Answer one question' },
        { kind: 'verse', title: 'Memorize a verse' },
        { kind: 'gratitude', title: 'Practice gratitude' },
      ],
      passage: null,
      scripts: null,
      goals: null,
    },
  ],
  weekly: [
    {
      week: weekKey(now),
      quests: [
        { kind: 'read-word', target: 5, title: 'Read the Word 5 days' },
        { kind: 'pray', target: 3, title: 'Pray 3 times' },
        { kind: 'circle-fire', target: 5, title: 'Light the Circle fire 5 nights' },
      ],
    },
  ],
})
