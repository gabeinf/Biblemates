// `ios/` is committed, so app.json does not reach Info.plist by itself: a missing sentence closes the app on the prompt.
import { describe, expect, it, jest } from '@jest/globals'

// Jest runs in apps/mobile. No Node types in this app, hence the narrow one here.
const { readFileSync } = jest.requireActual<{ readFileSync(path: string, encoding: 'utf8'): string }>('fs')
const app = JSON.parse(readFileSync('app.json', 'utf8')).expo
const plist = readFileSync('ios/Biblemates/Info.plist', 'utf8')

const KEYS: Record<string, string> = {
  contactsPermission: 'NSContactsUsageDescription',
}

/** Every permission sentence app.json asks for, from `ios.infoPlist` and from the plugins. */
const asked: [string, string][] = [
  ...Object.entries(app.ios.infoPlist as Record<string, unknown>).filter(([k]) => k.endsWith('UsageDescription')),
  ...(app.plugins as unknown[])
    .flatMap((p) => (Array.isArray(p) ? Object.entries(p[1] as object) : []))
    .filter(([k]) => k.endsWith('Permission'))
    .map(([k, v]) => [KEYS[k] ?? k, v]),
].filter((e): e is [string, string] => typeof e[1] === 'string')

describe('Info.plist', () => {
  it.each(asked)('has %s with the sentence from app.json', (key, sentence) => {
    expect(plist).toContain(`<key>${key}</key>\n\t<string>${sentence}</string>`)
  })

  it('asks for nothing the app never uses', () => {
    const used = [...plist.matchAll(/<key>(\w+UsageDescription)<\/key>/g)].map((m) => m[1])
    expect(used).toEqual(['NSContactsUsageDescription'])
  })
})

describe('native launch screen', () => {
  const colorset = 'ios/Biblemates/Images.xcassets/SplashScreenBackground.colorset/Contents.json'
  const [, splash] = (app.plugins as [string, { backgroundColor?: string }][]).find(
    (p) => p[0] === 'expo-splash-screen',
  )!

  it('has the background colour of app.json', () => {
    const { components } = JSON.parse(readFileSync(colorset, 'utf8')).colors[0].color
    const hex = ['red', 'green', 'blue']
      .map((k) => Math.round(Number(components[k]) * 255).toString(16).padStart(2, '0'))
      .join('')
    expect(`#${hex}`.toUpperCase()).toBe(splash.backgroundColor)
  })
})
