/**
 * What the app expects from each character `.riv`. An artist re-export must keep these names;
 * rive-contract.test.ts fails when the map and the contract drift apart.
 * Inputs are ViewModel properties on the artboard's default instance.
 */
export const RIVE_CONTRACT = {
  /** assets/rive/biblemates.riv, shipped today. */
  intro: {
    artboard: 'Intro',
    booleans: ['reduceMotion'],
    numbers: [],
    triggers: ['skip', 'landed', 'onboardingReady', 'continueTapped'],
  },
  /**
   * assets/rive/sheep.riv. The mood is a number property `mood` on the ViewModel `Sheep` (the native runtime cannot set
   * state-machine inputs), the fills are bound to color properties `tint_<hex>` (see sheep-tint.ts, sheepLook.ts), the
   * accessories are the enums `hat`, `glasses`, `neck` and `lashes` (boolean) selects lashes + the girl proportions.
   * The artboard (400x480: 80 of empty headroom for tall hats) and machine are both named Sheep.
   * rive-contract.test.ts checks the names are in the binary.
   */
  lamb: {
    artboard: 'Sheep',
    stateMachine: 'Sheep',
    viewModel: 'Sheep',
    booleans: ['lashes'],
    numbers: ['mood'],
    enums: ['hat', 'glasses', 'neck'],
    /** The file's own click listener on the sheep fires `hop`. */
    triggers: ['hop'],
  },
  /**
   * The avatar, also in sheep.riv: a 256x256 head-and-shoulders crop of the Sheep artboard itself, on the same ViewModel.
   * Nothing moves in it: its state machine is empty, and only there because the runtimes bind data through one.
   */
  pfp: {
    artboard: 'Pfp',
    stateMachine: 'Pfp',
    viewModel: 'Sheep',
    booleans: ['lashes'],
    numbers: [],
    enums: ['hat', 'glasses', 'neck'],
    triggers: [],
  },
} as const

/**
 * Hats, glasses and neckwear drawn in rive/sheep/acc but not yet in the exported sheep.riv: the sheep wears none in their
 * place. Empty it with the next export (`rive . --publish`, which needs `rive login`); the contract test says when.
 */
export const NOT_IN_RIV: readonly string[] = ['star', 'wreath']

export type Character = keyof typeof RIVE_CONTRACT

/** The sheep's `mood` number input: index = value. Order is the file's. */
export const SHEEP_MOODS = [
  'idle',
  'happy',
  'excited',
  'celebrate',
  'sad',
  'sleepy',
  'surprised',
  'determined',
  'proud',
  'peek',
  'jump',
  'thinking',
  'curious',
  'encouraging',
] as const

export type SheepMood = (typeof SHEEP_MOODS)[number]

/** `mood` value for each sheep mood (not the scripture MoodId set). */
export const SHEEP_MOOD = Object.fromEntries(SHEEP_MOODS.map((m, i) => [m, i])) as Record<
  SheepMood,
  number
>

/** Sheep mood each Chibi mood plays (keys mirror ChibiMood in components/ui/Chibi.tsx). */
export const CHIBI_SHEEP_MOOD = {
  idle: 'idle',
  cheer: 'celebrate',
  reading: 'curious',
  think: 'thinking',
  waiting: 'encouraging',
} as const satisfies Record<string, SheepMood>

/**
 * Sets the sheep's `mood` on its ViewModel instance (sheep.riv has the property). Returns whether it was
 * set. A missing instance (still loading) is silent; a missing property or a throw is logged, never swallowed.
 */
export function setSheepMood(
  instance:
    | { numberProperty: (path: string) => { set: (v: number) => void } | undefined }
    | null
    | undefined,
  mood: SheepMood,
): boolean {
  if (!instance) return false
  try {
    const prop = instance.numberProperty('mood')
    if (!prop) {
      console.warn('sheep: the .riv has no `mood` property')
      return false
    }
    prop.set(SHEEP_MOOD[mood])
    return true
  } catch (e) {
    console.warn('sheep: could not set mood', e)
    return false
  }
}
