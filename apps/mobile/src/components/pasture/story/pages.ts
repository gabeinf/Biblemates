/** The words of the opening, the chapters, the seasons and a new building, page by page. */
import { PA, type Farm } from '@biblemates/pasture'
import { storyIcons } from '../../../theme/pasture/story'
import { CHAPTERS } from '../hud/rail'
import type { Beat } from '../store'

/** Words on the dark, or a milestone's card. `ray`: a milestone, moved on only by its own button. */
export type Cap = {
  cap: string
  kicker?: string
  small?: string
  icon?: string
  art?: string
  energy?: string
  seeds?: string[]
  note?: string
  ray?: boolean
  go?: string
}
export type Page = Beat | Cap

const barnaby = (t: string, more?: Partial<Beat>): Beat => ({ t, ...more })
const noa = (t: string, more?: Partial<Beat>): Beat => ({
  t,
  name: 'Noa',
  art: PA.portrait.beav(more?.happy ? { cls: 'happy' } : undefined),
  clip: `portrait/beav/${more?.happy ? 'happy' : 'idle'}`,
  ...more,
})

export const INTRO = (): Page[] => [
  {
    cap: '“While the earth remaineth, seedtime and harvest, and cold and heat, and summer and winter, and day and night shall not cease.”',
    small: 'GENESIS 8:22',
  },
  {
    cap: 'This was the greenest pasture in the valley. Then came three dry summers, and one by one the neighbors moved on.',
  },
  {
    cap: 'The grass died. The well fell in. Then the wind took the farmhouse.\n\nBut every night, one lamp was still lit.',
  },
  barnaby('Oh! A visitor. Mind the nails. And the hole. And the other hole.'),
  barnaby(
    'I’m Barnaby. That heap behind me was the farmhouse. I kept the lamp on, in case anyone came home.',
  ),
  barnaby(
    'Fifty wood and twenty-five stone would put her right, and she would be yours. I have the axe. What I never had was the help.',
    { gifts: { art: [storyIcons.axe] }, go: 'Let’s rebuild it' },
  ),
]

const CHAPTER_LINES: Record<number, string[]> = {
  2: [
    'Six for six. You should have seen their faces at market.',
    'They thought this place was finished. I told them: seeds don’t know what year it is.',
    'New seeds are in at my shop. And I found some paint for your house.',
  ],
  3: [
    'Look at town. Smoke in the chimneys. Two families walked up the road last night.',
    'My grandmother never picked the corners of a field. “Leave them for whoever needs them,” she’d say. So we do.',
  ],
  4: [
    'The old gate stands again. Grapes on both sides, just like the stories.',
    'I may have cried a little. Hay fever.',
  ],
  5: [
    'We set the long table in the square. Everybody is coming.',
    'I kept one lamp on. Look how many there are now.',
  ],
}

export function chapterPages(f: Farm, n: number): Page[] {
  const seeds = (PA.seasonal(f.sea()) as string[]).filter((k) => PA.C[k]!.ch === n).slice(0, 6)
  const lines = CHAPTER_LINES[n] ?? []
  return [
    {
      ray: true,
      kicker: `CHAPTER ${n - 1} COMPLETE`,
      cap: CHAPTERS[n - 1]!,
      energy: '+10 energy a day',
      seeds: seeds.map((k) => PA.packet(k, 24)),
      note: seeds.length ? 'New seeds at the shop' : undefined,
      go: 'Continue',
    },
    { kicker: `CHAPTER ${n}`, cap: CHAPTERS[n]! },
    ...lines.map((t, i) => barnaby(t, { go: 'Let’s go!', happy: i === lines.length - 1 })),
  ]
}

const SEASON_LINES = [
  'The almond trees are out. Everything wants to start over.',
  'Long days now. Drink something, and give them a drink too.',
  'Feel that? The good kind of tired. Harvest weather.',
  'First snow. The field is resting, but not all of it. Some things only grow in the cold.',
]

export function seasonPages(f: Farm): Page[] {
  const turned = f.st.turned
  if (!turned) return []
  const { i, got, back } = turned
  const what = [
    got ? `I brought in ${got} ripe crop${got > 1 ? 's' : ''} for you. They are in your bag.` : '',
    back ? `${back} that had not finished went back in their packets.` : '',
  ]
    .filter(Boolean)
    .join(' ')
  const seeds = (PA.seasonal(i) as string[]).filter(f.unlocked).slice(0, 6)
  return [
    { icon: PA.sIc(i, 46), cap: PA.SEASONS[i].name },
    barnaby(SEASON_LINES[i]!),
    ...(what ? [barnaby(what)] : []),
    barnaby('New seeds are in at the shop.', {
      happy: true,
      gifts: { art: seeds.map((k) => PA.packet(k, 23)) },
      go: 'Let’s plant',
    }),
  ]
}

export function builtPages(f: Farm): Page[] {
  return [
    {
      ray: true,
      kicker: 'NEW BUILDING',
      cap: 'The coop is done',
      art: PA.coop({ sea: f.sea() }),
      go: 'Continue',
    },
    noa(
      'There. Square corners, dry roof, four nests. All it needs now is somebody to live in it.',
      { happy: true },
    ),
    noa('Come by the workshop. I know some hens who are looking for a place.', { go: 'I will!' }),
  ]
}
