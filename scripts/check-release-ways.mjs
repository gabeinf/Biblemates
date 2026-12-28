// The last step of `pnpm verify`: nothing made for testing is in the app, neither in its code nor in the web build that the
// screenshots step has just exported. Zero deps; every hit says what to do about it.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const MOBILE = 'apps/mobile'
const SRC = `${MOBILE}/src`
const WEB = 'artifacts/web/_expo/static/js/web'
const TEST_FILE = /\.test\.tsx?$|\/__tests__\//

/** Every screen a player can open. A new one is added here on purpose. */
const SCREENS = [
  ...['/', '/sign-in', '/reset-password', '/welcome-back'],
  ...Array.from({ length: 13 }, (_, i) => `/onboarding/${i + 1}`),
  ...['/today', '/quests', '/pasture', '/study', '/circle', '/plan', '/home'],
  ...['/session', '/reader', '/notes', '/streak', '/together', '/celebrate', '/circle-setup'],
  ...['/chat', '/chat-history', '/profile', '/sheep-creator', '/+not-found'],
]
/** What the old dev tools said, and where they were. */
const WORDS = ['TEST FARM', 'dev:pro', 'Next day', 'Back to real time', '_design', 'art-check']

const urlOf = (file) =>
  `/${file
    .replace(/\.[jt]sx?$/, '')
    .split('/')
    .filter((s) => !/^\(.*\)$/.test(s) && s !== 'index')
    .join('/')}`

export const strayRoutes = (files) =>
  files
    .filter((f) => /\.[jt]sx?$/.test(f) && !/(^|\/)_layout\.[jt]sx?$/.test(f))
    .map(urlOf)
    .filter((url) => !SCREENS.includes(url))
    .map((url) => `${url} is not a screen of the app | fix: remove it, or add it to SCREENS here`)

/** Comments may talk about anything; a `//` inside a string (https://) is not one. */
const bare = (code) => code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '')

/** `file`: its path from the root of the repo. */
export function strayCode(file, code) {
  const text = bare(code)
  const from = [...text.matchAll(/(?:\bfrom|\bimport|\bimport\(|\brequire\()\s*['"`](\.[^'"`]+)/g)]
  return [
    ...from
      .map(([, path]) => join(dirname(file), path))
      .filter((path) => !path.startsWith(`${SRC}/`) || /\/__tests__\/|\.test$/.test(path))
      .filter((path) => !path.startsWith(`${MOBILE}/assets/`))
      .map((path) => `${file} imports ${path} | fix: the app may not use what is made for tests`),
    ...(/\b(__DEV__|NODE_ENV)\b/.test(text)
      ? [`${file} asks which build it is | fix: the app is the same for everybody, so take it out`]
      : []),
  ]
}

export const strayWords = (bundle) =>
  WORDS.filter((w) => bundle.includes(w)).map((w) => `"${w}" is in the web build | fix: find it`)

/** Expo's own list of every screen, at /_sitemap. It is in a release too unless it is turned off. */
export const sitemapOff = (app) =>
  app.expo.plugins.some((p) => p[0] === 'expo-router' && p[1]?.sitemap === false)
    ? []
    : ['app.json leaves /_sitemap on | fix: ["expo-router", { "sitemap": false }]']

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.chdir(resolve(dirname(fileURLToPath(import.meta.url)), '..'))
  const read = (f) => readFileSync(f, 'utf8')
  const code = readdirSync(SRC, { recursive: true })
    .map((f) => `${SRC}/${f}`)
    .filter((f) => /\.[jt]sx?$/.test(f) && !TEST_FILE.test(f))
  if (!existsSync(WEB)) {
    console.error('no web build to look into | fix: pnpm verify screenshots')
    process.exit(1)
  }
  const bundle = readdirSync(WEB)
    .filter((f) => f.endsWith('.js'))
    .map((f) => read(join(WEB, f)))
    .join('\n')
  const found = [
    ...strayRoutes(readdirSync(`${SRC}/app`, { recursive: true })),
    ...code.flatMap((f) => strayCode(f, read(f))),
    ...sitemapOff(JSON.parse(read(`${MOBILE}/app.json`))),
    ...strayWords(bundle),
    // or the words above would be missing only because nothing was read
    ...(bundle.includes('OFF TO TOWN') ? [] : ['the pasture is not in the web build']),
  ]
  if (found.length) {
    console.error(found.join('\n'))
    process.exit(1)
  }
  console.log(`release: ${code.length} files and the web build have nothing made for testing`)
}
