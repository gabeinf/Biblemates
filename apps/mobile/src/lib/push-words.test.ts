import { describe, expect, it } from '@jest/globals'
import { compose, type Activity } from '../../../../supabase/functions/_shared/words'
import bundled from '../data/sessions/scripts.json'
import { notificationRoute } from './notification-route'

const say = (kind: Activity['kind'], meta: Activity['meta'] = {}) =>
  compose({ kind, meta }, 'Rachel')

describe('the words of the circle pushes', () => {
  it.each([
    ['nudge', {}, 'Rachel nudged you. Your fire is waiting.', '/today'],
    ['lit', { day: '2027-01-02' }, 'Rachel lit their flame today.', '/circle'],
    ['all_in', {}, "Everyone is in. Your circle's fire is burning.", '/circle'],
    [
      'encouraged',
      { kind: 'praying', tag: 'healing' },
      'Rachel prayed for you today: Healing.',
      '/circle',
    ],
    ['encouraged', { kind: 'praying' }, 'Rachel prayed for you today.', '/circle'],
    ['encouraged', { kind: 'praying', tag: 'money' }, 'Rachel prayed for you today.', '/circle'],
  ] as const)('%s %j', (kind, meta, body, url) => {
    expect(say(kind, meta)).toEqual({ body, url })
    expect(notificationRoute(url)).toBe(url)
  })

  it('has a word for every tag the app offers', () => {
    for (const id of ['pray', 'qc'] as const) {
      const step = bundled[id].steps.find((s) => 'key' in s && s.key === 'ask')
      const opts = (step as { opts: { label: string; id: string }[] }).opts
      expect(opts.map((o) => o.label)).toEqual([
        'Healing',
        'Strength',
        'Wisdom',
        'Guidance',
        'Peace',
        'Joy',
      ])
      for (const o of opts)
        expect(say('encouraged', { kind: 'praying', tag: o.id })?.body).toContain(`: ${o.label}.`)
    }
  })

  it('pushes neither what is quiet nor what is only news', () => {
    expect(say('completed_reading', { quiet: true })).toBeNull() // the same act lit the flame
    expect(say('completed_reading', { quiet: false })).not.toBeNull()
    expect(say('encouraged', { kind: 'praying', quiet: true })).toBeNull()
    expect(say('shared_note', { quiet: true })).toBeNull()
    expect(say('lit_day')).toBeNull()
    expect(say('repaired')).toBeNull()
  })
})
