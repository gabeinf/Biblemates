import * as z from 'zod'

/** A step in the onboarding flow: screens 1–14 (route `/onboarding/<n>`). */
export const OnboardingStepIdSchema = z.number().int().min(1).max(14)
export type OnboardingStepId = z.infer<typeof OnboardingStepIdSchema>

/** A friend picked from the contacts. Lives in memory only: it is never persisted and never sent to a server. */
export const OnboardingFriendSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  phone: z.string().optional(),
})
export type OnboardingFriend = z.infer<typeof OnboardingFriendSchema>

/**
 * Answers collected during onboarding. Held in memory for the app session only: closing
 * the app starts onboarding over. Everything is optional: each step fills in its own fields.
 */
export const OnboardingDraftSchema = z.object({
  /** The circle fork (step 8): `create` starts a circle, `join` enters a friend's invite code. */
  path: z.enum(['create', 'join']).optional(),
  /** A circle's invite code: 6 to 12 uppercase hex characters (circles.invite_code; 6 for older circles, 10 for new). */
  inviteCode: z
    .string()
    .regex(/^[0-9A-F]{6,12}$/)
    .optional(),
  /** What the user's circle calls them (step 12). The sheep's own name lives in the look store. */
  displayName: z.string().trim().min(1).max(30).optional(),
  /** The new circle's name (step 9, create path) or the found circle's name (step 11, join path; display only). */
  circleName: z.string().trim().min(1).max(24).optional(),
  /** Days a week the circle reads together (step 9). */
  daysPerWeek: z.union([z.literal(3), z.literal(5), z.literal(7)]).optional(),
  /** Friends picked in step 10 (up to 10). */
  friends: z.array(OnboardingFriendSchema).max(10).optional(),
  /** Seeds earned in the first lesson (5 once it is done). They are written to the ledger at sign-up. */
  seeds: z.number().int().min(0).max(5).optional(),
})
export type OnboardingDraft = z.infer<typeof OnboardingDraftSchema>
