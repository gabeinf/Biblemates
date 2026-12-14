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
   * assets/rive/biblemates-sheep.riv. Read from the file itself: state-machine inputs (no ViewModel),
   * the single artboard and machine are both named Sheep. rive-contract.test.ts checks the names are in the binary.
   */
  lamb: {
    artboard: 'Sheep',
    stateMachine: 'Sheep',
    booleans: [],
    numbers: ['mood'],
    /** The file's own click listener on the sheep fires `hop`. */
    triggers: ['hop'],
  },
} as const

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
 * Sets the sheep's `mood` on its ViewModel instance. The shipped .riv has no ViewModel yet (and the 0.5 runtime's
 * input setter is deprecated and throws), so a missing instance or property, or any throw, is a quiet no-op.
 */
export function setSheepMood(
  instance:
    | { numberProperty: (path: string) => { set: (v: number) => void } | undefined }
    | null
    | undefined,
  mood: SheepMood,
): void {
  try {
    instance?.numberProperty('mood')?.set(SHEEP_MOOD[mood])
  } catch {
    // runtime can't drive the mood; the idle loop keeps playing
  }
}
