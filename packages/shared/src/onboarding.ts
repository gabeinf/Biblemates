import * as z from 'zod'

/** A step in the onboarding flow: screens 1–8 plus the join-with-code branch. */
export const OnboardingStepIdSchema = z.union([z.number().int().min(1).max(8), z.literal('join')])
export type OnboardingStepId = z.infer<typeof OnboardingStepIdSchema>

/**
 * Answers collected during onboarding. Held in memory for the app session only: closing
 * the app starts onboarding over.
 * Everything is optional: each step fills in its own fields.
 */
export const OnboardingDraftSchema = z.object({
  /** Last step the user reached in this session. */
  step: OnboardingStepIdSchema.optional(),
  /** `join` once a circle's invite code is entered (step 1 link or sign-up); otherwise the account starts `solo`. */
  path: z.enum(['solo', 'join']).optional(),
  /** What the user's circle calls them (step 8). The sheep's own name lives in the look store. */
  displayName: z.string().trim().min(1).max(30).optional(),
  /** A circle's invite code: 6 to 12 uppercase hex characters (circles.invite_code; 6 for older circles, 10 for new). */
  inviteCode: z
    .string()
    .regex(/^[0-9A-F]{6,12}$/)
    .optional(),
  /** Seeds earned in the first lesson (5 once it is done). They are written to the ledger at sign-up. */
  seeds: z.number().int().min(0).max(5).optional(),
})
export type OnboardingDraft = z.infer<typeof OnboardingDraftSchema>
