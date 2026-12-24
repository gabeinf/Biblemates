/** One quiet line the first time you look in during each part of the day. */
import type { State } from '@biblemates/pasture'
import { farm, type Phase, run, say, toDawn, ui } from '../../store'

const HELLO: Partial<Record<Phase, () => string>> = {
  late: () => `Nearly everyone is asleep. The lamp is on for you. Morning in ${toDawn()}.`,
  dawn: () => 'First light. There is dew on everything.',
  gold: () => 'The light has gone gold. Nearly supper.',
  eve: () => 'Evening. The flock is settling down. Shops close at 10.',
}
/** `hi9` is the design's name for it: saved with the farm, which keeps fields it does not know. */
type Greeted = State & { hi9?: string }

/** Waits a moment, then says it if nothing else is on screen. Answers the cleanup. */
export function hello(phase: Phase): (() => void) | undefined {
  const line = HELLO[phase],
    st: Greeted = farm().st,
    key = `${st.day}${phase}`
  if (!line || st.g < 99 || st.hi9 === key) return
  const t = setTimeout(() => {
    const u = ui()
    if (u.sheet || u.room || u.scene || u.ride || u.build || u.locked || u.phase !== phase) return
    run((f) => void ((f.st as Greeted).hi9 = key))
    say(line(), 5200)
  }, 700)
  return () => clearTimeout(t)
}
