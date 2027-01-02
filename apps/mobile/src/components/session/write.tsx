/** Answers in the player's own words: the `write` step, and a pick's "Say why". The text goes to the journal only. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, View } from 'react-native'
import { useDesignScale } from '../../hooks/use-design-scale'
import { useJournal } from '../../hooks/use-journal'
import { dropDraft, getDraft, saveEntry, setDraft } from '../../lib/journal-store'
import {
  fill,
  WRITE_MAX,
  type Ctx,
  type EntryKind,
  type WriteStep,
} from '../../lib/session-scripts'
import { ss } from '../../theme/session'
import { AnswerField } from '../journal/AnswerField'
import { Txt } from '../quests/parts'
import { SoftScroll } from '../ui/SoftScroll'
import type { StepApi } from './steps'

/** Where a step's words belong: drafts are kept by `at`, entries dated `day`. */
export type WriteAt = { at: string; day: string }

/** Keeps what was written under these drafts in the journal. */
export function keepDrafts(
  { at, day }: WriteAt,
  fields: number,
  entry: { kind: EntryKind; question: string; ref: string | null },
  starters?: string[],
) {
  for (let f = 0; f < fields; f++) {
    const d = getDraft(`${at}:${f}`)
    const body = d?.text.trim()
    if (!d || !body || bare(body, starters)) continue
    saveEntry({
      ...entry,
      id: d.id,
      day,
      body,
      question: entry.question.slice(0, 400),
      createdAt: Date.now(),
    })
    dropDraft(`${at}:${f}`)
  }
}

/** The typed text of `fields` fields, saved on the device at every letter so it survives the app closing. */
export function useDrafts(at: string, fields: number, api: StepApi, starters?: string[]) {
  const { drafts } = useJournal()
  const texts = Array.from({ length: fields }, (_, f) => drafts[`${at}:${f}`]?.text ?? '')
  const kept = useRef(false)
  const type = (f: number, text: string) => {
    setDraft(`${at}:${f}`, text.slice(0, WRITE_MAX))
    api.touch()
    // and the session comes back to this step, even if the app is closed without leaving it
    if (!kept.current && text.trim()) {
      kept.current = true
      api.keep()
    }
  }
  return { texts, type, any: texts.some((t) => t.trim() && !bare(t, starters)) }
}

const opening = (starter: string) => `${starter.replace(/[….\s]+$/, '')} `
/** Nothing but a chip's words: not an answer yet. */
const bare = (text: string, starters?: string[]) =>
  !!starters?.some((s) => [s, opening(s)].some((o) => o.trim() === text.trim()))

export function WriteView({
  step,
  ctx,
  color,
  api,
  where,
  opened,
}: {
  step: WriteStep
  /** What the field was opened with: alone it is no answer. */
  opened?: string
  ctx: Ctx
  color: string
  api: StepApi
  where: WriteAt
}) {
  const u = useDesignScale()
  const fields = step.fields ?? 1
  const given = useMemo(
    () => (opened ? [opened, ...(step.starters ?? [])] : step.starters),
    [opened, step],
  )
  const { texts, type, any } = useDrafts(where.at, fields, api, given)
  const [focused, setFocused] = useState(-1)
  const question = fill(step.title, ctx)
  const { dock, next } = api

  useEffect(() => {
    dock({
      label: 'Keep it',
      ready: any,
      go: () => {
        if (!any) return
        keepDrafts(
          where,
          fields,
          { kind: step.kind ?? 'answer', question, ref: step.ref ?? null },
          given,
        )
        next()
      },
      later: { label: 'Skip', onPress: next },
    })
  }, [any, where, fields, step, given, question, dock, next])

  // A starter opens the field being written in, else the first empty one.
  const start = (s: string) => {
    const openings = step.starters!.map(opening)
    const unwritten = texts.findIndex((t) => !t || openings.includes(t))
    const f = focused >= 0 ? focused : Math.max(0, unwritten)
    const old = openings.find((o) => texts[f].startsWith(o))
    type(f, opening(s) + texts[f].slice(old?.length ?? 0))
  }

  return (
    <View style={{ gap: 7 * u }}>
      {!!step.starters?.length && (
        // one row, so three fields and the chips fit a small phone
        <SoftScroll
          horizontal
          color={ss.white}
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 6 * u }}
        >
          {step.starters.map((s, k) => (
            <Pressable
              key={k}
              testID={`starter-${k}`}
              onPress={() => start(s)}
              accessibilityRole="button"
              accessibilityLabel={`Start with: ${s}`}
              style={{
                minHeight: 44,
                justifyContent: 'center',
                borderWidth: 2 * u,
                borderRadius: 99,
                borderColor: color,
                backgroundColor: ss.field,
                paddingHorizontal: 11 * u,
              }}
            >
              <Txt size={10} weight={600} color={ss.ink}>
                {s}
              </Txt>
            </Pressable>
          ))}
        </SoftScroll>
      )}
      {texts.map((t, f) => (
        <AnswerField
          key={f}
          testID={`write-${f}`}
          value={t}
          onChange={(v) => type(f, v)}
          onFocus={() => setFocused(f)}
          label={fields > 1 ? `${question} ${f + 1} of ${fields}` : question}
          lines={fields > 1 ? 1 : 4}
        />
      ))}
      <Txt size={9} weight={600} color={ss.muted} style={{ textAlign: 'center' }}>
        Only you can read this.
      </Txt>
    </View>
  )
}
