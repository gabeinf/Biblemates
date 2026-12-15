/** The one path every chat message takes (HTTP /ask and the socket): gate, then ask, mapping failures to a code. */
import type { AskError, AskResponse } from '@biblemates/shared'
import { gateChat } from './auth'
import { ask, AskInputError } from './chat'

type Emit = Parameters<typeof ask>[2]
type Input = Parameters<typeof ask>[1]
export type AskFailure = Pick<AskError, 'message'> & {
  code: 'paywall' | 'rate_limited' | 'invalid' | 'failed'
}
export type AskOutcome = { ok: true; res: AskResponse } | { ok: false; error: AskFailure }

/** HTTP status for each failure code. */
export const ASK_STATUS = { invalid: 400, paywall: 402, rate_limited: 429, failed: 503 } as const

export async function askGated(
  userId: string,
  input: Input,
  emit: Emit,
  log: { error: (err: unknown, msg: string) => void },
): Promise<AskOutcome> {
  try {
    const gate = await gateChat(userId)
    if (!gate.ok) return { ok: false, error: { code: gate.code, message: gate.message } }
    return { ok: true, res: await ask(userId, input, emit) }
  } catch (err) {
    if (err instanceof AskInputError)
      return { ok: false, error: { code: 'invalid', message: err.message } }
    log.error(err, 'ask failed')
    return {
      ok: false,
      error: { code: 'failed', message: 'Something went wrong. Please try again.' },
    }
  }
}
