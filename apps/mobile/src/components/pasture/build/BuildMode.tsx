import { useEffect } from 'react'
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native'
import Animated, {
  Easing,
  ReduceMotion,
  SlideInDown,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated'
import { Group, Paint, Path, Picture, RoundedRect } from '@shopify/react-native-skia'
import { COLS, DAYS_TO_BUILD, GY, PA, ROWS, TH, TOWN, TW, type Farm } from '@biblemates/pasture'
import { buildColors as c, UNDO_ICON } from '../../../theme/pasture/build'
import { still } from '../art'
import { Label } from '../hud/shared'
import { SoftScroll } from '../../ui/SoftScroll'
import { ArtImage } from '../parts/ArtImage'
import { BigButton } from '../parts/BigButton'
import { useStage, Z, type Stage } from '../stage'
import {
  camera,
  close,
  farm,
  glide,
  lock,
  onTap,
  run,
  say,
  setUi,
  ui,
  useFarm,
  useUi,
  type BuildState,
} from '../store'
import { square } from '../world/field/Square'
import { buildLift } from './finger'

const { CATS, D, PIECES } = PA
/** Design px the view slides up, so the rows under the tray can be reached. */
const SLIDE = 146
const MODES = [
  ['place', 'Place'],
  ['move', 'Move'],
  ['away', 'Put away'],
] as const
const ease = {
  duration: 400,
  easing: Easing.bezier(0.23, 1, 0.32, 1),
  reduceMotion: ReduceMotion.System,
}
const nameOf = (k: string) => (k === 'coop' ? 'Chicken coop' : D[k].name)
const fits = (f: Farm) => !!f.held && f.clear(f.held.c, f.held.r, f.held.w, f.held.h)
const firstOf = (f: Farm, list: string[]) => list.find((k) => f.avail(k) > 0)

/** Where the ghost's drawing goes, from the corner of its first tile. */
export function ghostOf(k: string, h: number, sea: number) {
  if (k === 'coop') return { svg: PA.coop({ sea }) as string, y: h * TH - 112 + 4 }
  if (D[k].big) return { svg: PA.bigPiece(k) as string, y: h * TH - (D[k] as any).H + 4 }
  PA.pieceSea(sea)
  return { svg: PA.piece(k, 0) as string, y: -11 }
}

/** Sends the ghost back where it came from, or drops it for good. */
const putBack = () => void run((f) => void f.drop(false))

/** "Place here": the ghost stays, with dust along its foot. */
function place() {
  const p = farm().held
  if (!p || !fits(farm())) return
  run((f) => {
    f.drop(true)
    const r = p.r + p.h - 1
    return {
      ok: true,
      fx: [
        { t: 'place', c: p.c, r: p.r },
        ...Array.from({ length: p.w }, (_, i) => ({
          t: 'puff' as const,
          c: p.c + i,
          r,
          color: c.dust,
          n: 6,
        })),
      ],
    }
  })
}

/** "Build here": Noa takes the order, says where the coop will stand and gets to work. */
function orderCoop() {
  const p = farm().held
  if (!p || !fits(farm())) return
  const f = farm()
  const res = run((g) => {
    g.held = null
    const got = g.orderCoop(p.c, p.r)
    if (!got.ok) return got
    return {
      ...got,
      fx: Array.from({ length: p.w }, (_, i) => ({
        t: 'puff' as const,
        c: p.c + i,
        r: p.r + p.h - 1,
        color: c.dust,
        n: 8,
      })),
    }
  })
  setUi({ build: null })
  if (!res.ok) return
  const done = f.st.day + DAYS_TO_BUILD
  const noa = { name: 'Noa', art: PA.portrait.beav() as string }
  lock(true)
  setTimeout(() => {
    if (farm() !== f) return
    setUi({
      locked: false,
      scene: {
        k: 'story',
        beats: [
          { ...noa, t: 'Good spot. Drains well, and the hens will get the morning sun.' },
          {
            ...noa,
            t: `Three days. I will be here working, so the shop is shut until ${f.seasonName(done)} ${f.dayOfSeason(done)}.`,
            go: 'Thank you, Noa',
          },
        ],
      },
    })
  }, 500)
}

/** The tray and buttons. `mode: 'coop'` places Noa's coop. Card 11. */
export function BuildMode({ build }: { build: BuildState }) {
  const coop = build.mode === 'coop'
  const stage = useStage()
  const { min, max } = stage.pan
  const f = useFarm()

  useEffect(() => {
    const { place, build } = ui()
    if (place !== 'farm') {
      say('Build works at home.')
      return close('build')
    }
    run((g) => {
      g.undo = []
      g.held = null
      g.st.tool = 'hand'
      if (coop) {
        const [col, row] = g.spot(4, 3, (camera.x.value + 120) / TW)
        g.held = { k: 'coop', c: col, r: row, w: 4, h: 3 }
        glide((col + 2) * TW - 150, 500)
      } else g.st.own.build = 1
    })
    if (!coop && build && !build.k) {
      const first = firstOf(farm(), PIECES)
      if (first) setUi({ build: { ...build, k: first, cat: D[first].cat ?? 0 } })
    }
    return () => {
      buildLift()
      square.value = { ...square.value, on: false }
    }
    // once per visit, and again for a farm the server replaced; `build` changes as the tray goes, so it is read from the store
  }, [coop, f])

  useEffect(() => {
    if (coop) return
    camera.y.value = withTiming(SLIDE + Math.max(0, max), ease)
    return () => {
      camera.y.value = withTiming(min, ease)
    }
  }, [coop, min, max])

  // while building, every tap on the world is for the ghost or the grid
  useEffect(
    () =>
      onTap(40, (x, y) => {
        const col = Math.floor(x / TW),
          row = Math.floor((y - GY) / TH)
        run((g) => {
          if (!coop) return g.buildTap(build.mode as 'place', col, row, build.k)
          g.moveHeld(col - 1, row - 1)
        })
        return true
      }),
    [coop, build],
  )

  return (
    <>
      {f.held && <InHand stage={stage} />}
      {coop ? <CoopPanel f={f} /> : <Tray f={f} build={build} />}
    </>
  )
}

/** The canvas has nothing for a screen reader: the ghost, named, which it can also move. */
function InHand({ stage: { u } }: { stage: Stage }) {
  const f = useFarm()
  const follow = useAnimatedStyle(() => ({
    transform: [{ translateX: -camera.x.value * u }, { translateY: -camera.y.value * u }],
  }))
  const p = f.held
  if (!p) return null
  const steps = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, follow]}>
      <View
        accessible
        accessibilityLabel={`${nameOf(p.k)} in hand. ${fits(f) ? 'It fits here.' : 'Something is in the way there.'}`}
        accessibilityActions={Object.keys(steps).map((way) => ({
          name: way,
          label: `Move ${way}`,
        }))}
        onAccessibilityAction={(e) => {
          const [dc, dr] = steps[e.nativeEvent.actionName as keyof typeof steps]
          run((g) => g.moveHeld(p.c + dc, p.r + dr))
          const now = farm().held!
          // the view follows, so the ghost is never moved off the screen
          glide((now.c + now.w / 2) * TW - 150, 200)
          AccessibilityInfo.announceForAccessibility(
            fits(farm()) ? 'It fits here.' : 'Something is in the way there.',
          )
        }}
        style={{
          position: 'absolute',
          left: p.c * TW * u,
          top: (GY + p.r * TH) * u,
          width: p.w * TW * u,
          height: p.h * TH * u,
        }}
      />
    </Animated.View>
  )
}

function CoopPanel({ f }: { f: Farm }) {
  const { u } = useStage()
  const ok = fits(f)
  return (
    <Animated.View
      entering={SlideInDown}
      style={{
        position: 'absolute',
        left: 12 * u,
        right: 12 * u,
        bottom: 26 * u,
        borderRadius: 20 * u,
        backgroundColor: c.panel,
        boxShadow: `0 ${4 * u}px 0 ${c.cardEdge}, 0 ${10 * u}px ${24 * u}px ${-10 * u}px ${c.cardShade}`,
        paddingTop: 13 * u,
        paddingHorizontal: 14 * u,
        paddingBottom: 16 * u,
      }}
    >
      <Label size={12.5} weight={600} line={17} style={[styles.middle, { marginBottom: 11 * u }]}>
        {ok
          ? 'Drag the coop, or tap where you want it.'
          : 'Something is in the way. Clear it later, or pick open grass.'}
      </Label>
      <View style={{ flexDirection: 'row', gap: 9 * u }}>
        <Second
          label="Not now"
          onPress={() => {
            run((g) => {
              g.held = null
              g.st.plan = null
            })
            say('No charge. Noa keeps the plans ready.')
            close('build')
          }}
        />
        <BigButton label="Build here" disabled={!ok} onPress={orderCoop} style={styles.grow} />
      </View>
    </Animated.View>
  )
}

/** The pale button beside the green one. */
function Second({ label, onPress }: { label: string; onPress: () => void }) {
  const { u } = useStage()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        styles.center,
        {
          flex: 0.7,
          height: 46 * u,
          borderRadius: 14 * u,
          backgroundColor: c.track,
          boxShadow: `0 ${4 * u}px 0 ${c.trackEdge}`,
        },
      ]}
    >
      <Label size={13} color={c.brown}>
        {label}
      </Label>
    </Pressable>
  )
}

function hintOf(f: Farm, { mode, k }: BuildState): string {
  if (f.held)
    return fits(f)
      ? `${nameOf(f.held.k)}: drag it, or tap a spot.`
      : 'Something is in the way there.'
  if (mode === 'move') return 'Tap anything you placed to pick it up. Coops too.'
  if (mode === 'away') return 'Tap or drag over pieces to put them in your bag.'
  if (!k) return 'Pick a piece.'
  const d = D[k] as any
  if (!f.avail(k) && !d.price) return `${d.name}: that was the last one.`
  if (!f.avail(k))
    return `${d.name}: ${d.price.toLocaleString()} coins${d.pack ? ` for ${d.pack}` : ''} at Lydia’s market.`
  const held = f.st.decor[k],
    made = f.made(k)
  const more = held
    ? ` ${held} held${made ? `, ${made} more from your ${d.mk.wood ? 'wood' : 'stone'}` : ''}.`
    : made
      ? ` ${Object.entries(d.mk)
          .map(([a, n]) => `${n} ${a}`)
          .join(', ')} each.`
      : ''
  return `${d.name}: ${d.line ? 'drag to lay' : 'tap to place'}.${more}`
}

function Tray({ f, build }: { f: Farm; build: BuildState }) {
  const { u } = useStage()
  const { mode, k, cat } = build
  // what Lydia does not sell shows only while there is one
  const pieces = (PIECES as string[]).filter(
    (x) => D[x].cat === cat && (D[x].price || x === k || f.avail(x)),
  )
  const set = (next: Partial<BuildState>) => setUi({ build: { ...build, ...next } })
  const hint = hintOf(f, build)
  const cant = !f.held && !f.undo.length
  return (
    <>
      <View
        pointerEvents="none"
        style={{ position: 'absolute', left: 12 * u, right: 12 * u, bottom: 151 * u }}
      >
        <View
          accessibilityLiveRegion="polite"
          style={{
            borderRadius: 13 * u,
            backgroundColor: c.hint,
            boxShadow: `0 ${2 * u}px 0 ${c.panelShade}`,
            paddingVertical: 7 * u,
            paddingHorizontal: 10 * u,
          }}
        >
          <Label size={11} weight={600} line={14} style={styles.middle}>
            {hint}
          </Label>
        </View>
      </View>
      <Animated.View
        entering={SlideInDown}
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 143 * u,
          borderTopLeftRadius: 20 * u,
          borderTopRightRadius: 20 * u,
          backgroundColor: c.panel,
          boxShadow: `0 ${-3 * u}px 0 ${c.panelEdge}`,
          paddingTop: 9 * u,
          paddingHorizontal: 10 * u,
        }}
      >
        <View style={{ flexDirection: 'row', gap: 6 * u, height: 32 * u }}>
          <View
            style={[
              styles.grow,
              styles.row,
              { borderRadius: 11 * u, backgroundColor: c.track, padding: 3 * u },
            ]}
          >
            {MODES.map(([m, name]) => (
              <Pressable
                key={m}
                accessibilityRole="button"
                accessibilityLabel={name}
                accessibilityState={{ selected: mode === m }}
                onPress={() => {
                  if (f.held) putBack()
                  set({ mode: m })
                }}
                style={[
                  styles.grow,
                  styles.center,
                  { borderRadius: 9 * u },
                  mode === m && {
                    backgroundColor: c.white,
                    boxShadow: `0 ${2 * u}px 0 ${c.panelShade}`,
                  },
                ]}
              >
                <Label size={10.5} color={mode === m ? c.ink : c.brown}>
                  {name}
                </Label>
              </Pressable>
            ))}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Undo"
            accessibilityState={{ disabled: cant }}
            disabled={cant}
            onPress={() => run((g) => void g.undoLast())}
            style={[
              styles.center,
              {
                width: 34 * u,
                borderRadius: 11 * u,
                backgroundColor: c.track,
                opacity: cant ? 0.4 : 1,
              },
            ]}
          >
            <ArtImage svg={UNDO_ICON} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Done"
            onPress={() => {
              if (f.held) putBack()
              close('build')
            }}
            style={[
              styles.center,
              {
                width: 52 * u,
                borderRadius: 11 * u,
                backgroundColor: c.done,
                boxShadow: `0 ${3 * u}px 0 ${c.doneEdge}`,
              },
            ]}
          >
            <Label size={10.5} color={c.white}>
              Done
            </Label>
          </Pressable>
        </View>
        {f.held ? (
          <View style={{ flexDirection: 'row', gap: 9 * u, marginTop: 14 * u }}>
            <Second label={f.held.from ? 'Put it back' : 'Not now'} onPress={putBack} />
            <BigButton
              label="Place here"
              disabled={!fits(f)}
              onPress={() => {
                const { k: put, from } = f.held!
                place()
                if (!from && !f.avail(put)) set({ k: null })
              }}
              style={styles.grow}
            />
          </View>
        ) : mode !== 'place' ? (
          <View
            style={[
              styles.row,
              {
                alignItems: 'center',
                gap: 12 * u,
                marginTop: 13 * u,
                borderRadius: 14 * u,
                backgroundColor: c.piece,
                paddingVertical: 8 * u,
                paddingHorizontal: 14 * u,
              },
            ]}
          >
            <ArtImage svg={PA.decor(mode === 'move' ? 'bench' : 'hay', 34)} />
            <Label size={11} weight={600} line={15} color={c.note} style={styles.grow}>
              {mode === 'move'
                ? 'Your house, market box and well stay where they are.'
                : 'Nothing is lost. Pieces go back to your bag to use again.'}
            </Label>
          </View>
        ) : (
          <>
            <View
              style={{
                flexDirection: 'row',
                gap: 5 * u,
                height: 22 * u,
                marginTop: 7 * u,
                marginBottom: 5 * u,
              }}
            >
              {(CATS as string[]).map((name, i) => (
                <Pressable
                  key={name}
                  accessibilityRole="button"
                  accessibilityLabel={name}
                  accessibilityState={{ selected: cat === i }}
                  hitSlop={{ top: 6 * u, bottom: 4 * u }}
                  onPress={() => {
                    const list = (PIECES as string[]).filter((x) => D[x].cat === i)
                    set({ cat: i, k: firstOf(f, list) ?? list[0] })
                  }}
                  style={[
                    styles.center,
                    { flexGrow: 1, borderRadius: 8 * u },
                    cat === i && { backgroundColor: c.catOn },
                  ]}
                >
                  <Label size={9.5} color={cat === i ? c.catOnText : c.soft}>
                    {name}
                  </Label>
                </Pressable>
              ))}
            </View>
            <SoftScroll
              color={c.panel}
              key={cat}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{
                gap: 6 * u,
                paddingTop: 3 * u,
                paddingHorizontal: 3 * u,
                paddingBottom: 4 * u,
              }}
            >
              {pieces.map((x) => {
                const n = f.avail(x),
                  on = x === k
                return (
                  <Pressable
                    key={x}
                    accessibilityRole="button"
                    accessibilityLabel={`${D[x].name}, ${n ? `${n} ready` : 'none'}`}
                    accessibilityState={{ selected: on }}
                    onPress={() => set({ k: x })}
                    style={[
                      styles.center,
                      {
                        width: 46 * u,
                        height: 44 * u,
                        borderRadius: 12 * u,
                        backgroundColor: on ? c.white : c.piece,
                      },
                      on && { boxShadow: `0 0 0 ${2.5 * u}px ${c.done}` },
                    ]}
                  >
                    <ArtImage svg={PA.decor(x, 30)} style={{ opacity: n ? 1 : 0.38 }} />
                    {n > 0 && (
                      <View
                        style={[
                          styles.center,
                          {
                            position: 'absolute',
                            right: -2 * u,
                            top: -3 * u,
                            minWidth: 17 * u,
                            height: 16 * u,
                            paddingHorizontal: 4 * u,
                            borderRadius: 9 * u,
                            backgroundColor: f.st.decor[x] ? c.brown : c.made,
                          },
                        ]}
                      >
                        <Label size={9.5} color={c.white}>
                          {n > 99 ? '99+' : n}
                        </Label>
                      </View>
                    )}
                  </Pressable>
                )
              })}
            </SoftScroll>
          </>
        )}
      </Animated.View>
    </>
  )
}

const LINES = (() => {
  const x0 = (TOWN + 1) * TW,
    x1 = COLS * TW,
    y1 = GY + ROWS * TH
  let d = ''
  for (let x = x0; x < x1; x += TW) d += `M${x + 0.5} ${GY}V${y1}`
  for (let y = GY; y < y1; y += TH) d += `M${x0} ${y + 0.5}H${x1}`
  return d
})()

/** The grid and the ghost in hand, in Skia. Card 11. */
export function BuildLayer(_: { stage: Stage }) {
  const mode = useUi((s) => s.build?.mode)
  const f = useFarm()
  if (!mode) return null
  const p = f.held
  const art = p && ghostOf(p.k, p.h, f.sea())
  return (
    <>
      {mode !== 'coop' && (
        <Group zIndex={Z.still}>
          <Path path={LINES} style="stroke" strokeWidth={1} color={c.grid} />
        </Group>
      )}
      {p && art && (
        <Group zIndex={Z.fx}>
          {Array.from({ length: p.w * p.h }, (_, i) => {
            const col = p.c + (i % p.w),
              row = p.r + Math.floor(i / p.w),
              rect = { x: col * TW + 1, y: GY + row * TH + 1, width: TW - 2, height: TH - 2, r: 5 }
            return (
              <Group key={i}>
                <RoundedRect
                  {...rect}
                  color={f.open(col, row) && !f.at(col, row) ? c.fits : c.blocked}
                />
                <RoundedRect {...rect} style="stroke" strokeWidth={1.5} color={c.white} />
              </Group>
            )
          })}
          <Group
            transform={[{ translateX: p.c * TW }, { translateY: GY + p.r * TH + art.y }]}
            layer={<Paint opacity={fits(f) ? 0.9 : 0.5} />}
          >
            <Picture picture={still(art.svg)} />
          </Group>
        </Group>
      )}
    </>
  )
}

const styles = StyleSheet.create({
  middle: { textAlign: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1 },
  row: { flexDirection: 'row' },
})
