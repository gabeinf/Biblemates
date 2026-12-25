/**
 * No request waits for ever: a server that takes the connection and never answers would leave a screen loading with no way out.
 * No native modules here, so the Bible text and the query client can use it too.
 */
export const GIVE_UP_MS = 10_000
/** What the player reads when it happens. */
export const NO_ANSWER = 'The server did not answer. Check your connection and try again.'

// some services throw the library's own error, which is a plain object
const isNoAnswer = (e: unknown) =>
  !!(e as { message?: string } | null)?.message?.includes(NO_ANSWER)

/** fetch that fails after `ms`, also when the answer stops half way. */
export async function fetchInTime(
  input: RequestInfo | URL,
  init?: RequestInit,
  ms = GIVE_UP_MS,
): Promise<Response> {
  const late = new AbortController()
  // Not cleared once the headers are in: the body has to come in time as well. After that the abort does nothing.
  setTimeout(() => late.abort(new Error(NO_ANSWER)), ms)
  try {
    return await fetch(input as RequestInfo, { ...init, signal: late.signal })
  } catch (e) {
    throw late.signal.aborted ? new Error(NO_ANSWER) : e
  }
}

/** React Query: two more tries for a blip, none after a wait that long. "Try again" is on the screen by then. */
export const retryQuick = (failures: number, e: unknown) => failures < 2 && !isNoAnswer(e)

/** The library puts the kind of error in front ("TypeError: Failed to fetch"): nothing a player can use. */
export const errorText = (e: Error) =>
  isNoAnswer(e)
    ? NO_ANSWER
    : /network request failed|failed to fetch|load failed|network connection|AbortError/i.test(
          e.message,
        )
      ? 'No connection. Check it and try again.'
      : e.message
