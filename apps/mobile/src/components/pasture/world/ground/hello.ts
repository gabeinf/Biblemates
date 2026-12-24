/** One quiet line the first time you look in during each part of the day. */
import { farm, type Phase, say, toDawn, ui } from '../../store'

const HELLO: Partial<Record<Phase, () => string>> = {
  late: () => `Nearly everyone is asleep. The lamp is on for you. Morning in ${toDawn()}.`,
  dawn: () => 'First light. There is dew on everything.',
  gold: () => 'The light has gone gold. Nearly supper.',
  eve: () => 'Evening. The flock is settling down. Shops close at 10.',
}
// shortcut: remembered until the app restarts; keep it in the save if the line comes back too often
let said = ''

/** Waits a moment, then says it if nothing else is on screen. Answers the cleanup. */
export function hello(phase: Phase): (() => void) | undefined {
  const line = HELLO[phase],
    { st } = farm(),
    key = `${st.day}${phase}`
  if (!line || st.g < 99 || said === key) return
  const t = setTimeout(() => {
    const u = ui()
    if (u.sheet || u.room || u.scene || u.ride || u.build || u.locked || u.phase !== phase) return
    said = key
    say(line(), 5200)
  }, 700)
  return () => clearTimeout(t)
}
