/**
 * Hook points for sound and haptics (out of scope for guided sessions v1). Every place that should one day make a sound
 * or buzz calls `feedback()`; today it does nothing. Wire the real thing here and nowhere else.
 */
export type SessionFeedback = 'correct' | 'wrong' | 'hold-complete' | 'done'

export function feedback(event: SessionFeedback): void {
  void event // no-op on purpose
}
