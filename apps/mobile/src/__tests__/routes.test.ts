// Every screen has a way in and a way out. In: from the first screens, follow what each one imports and where that leads.
// Out: e2e/ways-out.spec.ts leaves every signed-in screen by its own button; this keeps that list whole.
import { describe, expect, it, jest } from '@jest/globals'
import { nextStep } from '../lib/onboarding-flow'

const fs = jest.requireActual('node:fs') as {
  readdirSync: (dir: string, o: { recursive: true }) => string[]
  readFileSync: (path: string, encoding: 'utf8') => string
  existsSync: (path: string) => boolean
}
const { dirname, join, resolve } = jest.requireActual('node:path') as {
  dirname: (p: string) => string
  join: (...p: string[]) => string
  resolve: (...p: string[]) => string
}
const SRC = resolve('src') // jest runs in apps/mobile
const APP = join(SRC, 'app')

/** Old screens nothing in the app opens any more, only a link. What becomes of them: issue #403. Never add to it. */
const LINK_ONLY = [
  '/bible',
  '/chat',
  '/chat-history',
  '/guided',
  '/prayer',
  '/reflect',
  '/verse-reflections',
]
/** Not for players: the kit gallery (development), and the redirects of the old Home tab and of unknown links. */
const NOT_SCREENS = ['/_design', '/home', '/+not-found']
/** These name routes without opening them: what a push may open, and where a moment may show. */
const NOT_LINKS = ['lib/notification-route.ts', 'lib/moments.ts'].map((f) => join(SRC, f))

const files = fs.readdirSync(APP, { recursive: true }).filter((f) => f.endsWith('.tsx'))
const urlOf = (f: string) =>
  `/${f
    .replace(/\.tsx$/, '')
    .split('/')
    .filter((s) => !/^\(.*\)$/.test(s) && s !== 'index')
    .join('/')}`
const routes = new Map(
  files.filter((f) => !f.endsWith('_layout.tsx')).map((f) => [urlOf(f), join(APP, f)]),
)
const tabs = files.filter((f) => /\(tabs\)\/(?!_layout)/.test(f)).map(urlOf)

const code = (file: string) =>
  fs
    .readFileSync(file, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|\s)\/\/.*$/gm, '')
const fileAt = (path: string) =>
  ['.ts', '.tsx', '/index.ts', '/index.tsx'].map((e) => path + e).find((p) => fs.existsSync(p))
/** The file and all it imports, however deep. */
function reach(file: string, seen = new Set<string>()): Set<string> {
  if (seen.has(file)) return seen
  seen.add(file)
  for (const [, path] of code(file).matchAll(/(?:from|import\(|require\()\s*'(\.[^']+)'/g)) {
    const next = fileAt(resolve(dirname(file), path))
    if (next) reach(next, seen)
  }
  return seen
}
/** The layouts a screen opens inside. */
function layouts(file: string): string[] {
  const dir = dirname(file)
  const here = join(dir, '_layout.tsx')
  return [...(fs.existsSync(here) ? [here] : []), ...(dir === APP ? [] : layouts(dir))]
}
/** The routes a screen can lead to: every quoted path in its code that is one. */
const leadsTo = (url: string) =>
  [routes.get(url)!, ...layouts(routes.get(url)!)]
    .flatMap((f) => [...reach(f)])
    .filter((f) => !NOT_LINKS.includes(f))
    .flatMap((f) => [...code(f).matchAll(/(?<!===\s*)['"`](\/[a-z][\w/-]*)/g)])
    .map(([, to]) => to)
    .filter((to) => to !== url && routes.has(to))

function opened() {
  const seen = new Set<string>()
  // a signed-out player starts at "/", a signed-in one on Today, with the tab bar
  const next = ['/', '/onboarding/1', ...tabs.filter((t) => !['/plan', '/home'].includes(t))]
  while (next.length) {
    const url = next.pop()!
    if (seen.has(url)) continue
    seen.add(url)
    next.push(...leadsTo(url))
    const step = Number(url.match(/^\/onboarding\/(\d+)$/)?.[1])
    if (step)
      for (const path of ['create', 'join'] as const) {
        const to = nextStep(step as Parameters<typeof nextStep>[0], path)
        if (to) next.push(`/onboarding/${to}`)
      }
  }
  return seen
}

describe('every screen', () => {
  it('can be opened from another one', () => {
    const seen = opened()
    expect(routes.size).toBeGreaterThan(35)
    const cutOff = [...routes.keys()].filter((r) => !seen.has(r) && !NOT_SCREENS.includes(r))
    expect(cutOff.sort()).toEqual(LINK_ONLY)
  })

  it('opens the streak from the Circle tab', () => {
    expect(code(routes.get('/circle')!)).toContain("navigate('/streak')")
    expect(code(join(SRC, 'components/circle/NoCircle.tsx'))).toContain("navigate('/streak')")
  })

  // /together, /paywall and /circle-setup lead on by themselves when a link opens them; their own buttons: streak.spec, paywall.test, screens.spec
  it('has its way out in e2e/ways-out.spec.ts', () => {
    const spec = fs.readFileSync(resolve(SRC, '../../../e2e/ways-out.spec.ts'), 'utf8')
    const signedIn = files
      .filter((f) => f.startsWith('(main)/') && !f.endsWith('_layout.tsx'))
      .map(urlOf)
    const missing = signedIn.filter(
      (r) => !new RegExp(`\\['${r}['?]`).test(spec) && (r === '/plan' || !tabs.includes(r)),
    )
    // it asks first, in a native alert the web does not draw: components/guided/GuidedShell.test.tsx presses Leave
    expect(missing).toEqual(['/guided'])
  })
})
