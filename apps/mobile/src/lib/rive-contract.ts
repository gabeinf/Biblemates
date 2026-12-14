import { MOOD_IDS, type MoodId } from '@biblemates/shared'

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
    triggers: ['skip', 'landed', 'onboardingReady', 'continueTapped'],
  },
  /** Sheep rig inputs the app will drive. Not yet verified against a .riv (the follow-up import adds that check); LambView renders static art until then. */
  lamb: {
    artboard: 'Lamb',
    booleans: ['reduceMotion'],
    triggers: [
      'pet',
      'mood_anxious',
      'mood_afraid',
      'mood_sad',
      'mood_lonely',
      'mood_overwhelmed',
      'mood_angry',
      'mood_guilty',
      'mood_doubting',
      'mood_hopeful',
      'mood_grateful',
      'mood_joyful',
    ],
  },
} as const

export type Character = keyof typeof RIVE_CONTRACT

/** The lamb trigger that plays each scripture mood. */
export const LAMB_MOOD_INPUT = Object.fromEntries(
  MOOD_IDS.map((id) => [id, `mood_${id}`]),
) as Record<MoodId, string>
