/** The one tool button, its rail, the x that puts a tool away, and the line or seeds under them. */
import { useEffect, useRef, useState } from 'react'
import { Pressable, ScrollView, View, type GestureResponderEvent } from 'react-native'
import Animated, { FadeIn, FadeOut, SlideInRight } from 'react-native-reanimated'
import { PA, type Farm, type Tool } from '@biblemates/pasture'
import { hudColors as c, hudIcons } from '../../../theme/pasture/hud'
import { ArtImage } from '../parts/ArtImage'
import { useStage } from '../stage'
import { mark, run, setUi, useUi } from '../store'
import { Bob, Label } from './shared'
import {
  bagCount,
  hold,
  pickTool,
  railBox,
  RAIL,
  railKeys,
  seedKeys,
  shortName,
  SLIDE,
  TAP_MS,
  toolAt,
  type RailKey,
} from './rail'

const NAMES: Record<string, string> = {
  bag: 'Bag',
  hoe: 'Hoe',
  axe: 'Axe',
  pick: 'Pickaxe',
  seed: 'Seeds',
  water: 'Water',
  build: 'Build',
}
const seedName = (sel: string) => shortName(PA.C[sel]!.name)

/** A tool's drawing, `w` wide where it is a can or a packet. */
function Icon({ k, farm: f, h }: { k: string; farm: Farm; h: number }) {
  if (k === 'bag') return <ArtImage svg={PA.bagIc(h)} size={h} />
  if (k === 'water') return <ArtImage svg={PA.can(f.st.water, f.cap(), h * 1.07)} size={h * 1.07} />
  if (k === 'seed') return <ArtImage svg={PA.packet(f.st.sel, h / 1.2)} size={h / 1.2} />
  return <ArtImage svg={hudIcons[k as 'hoe']} size={h} />
}

function Badge({ n, size = 19, ring = c.white }: { n: number; size?: number; ring?: string }) {
  const { u } = useStage()
  return (
    <View
      style={{
        position: 'absolute',
        right: 3 * u,
        top: 3 * u,
        minWidth: size * u,
        height: size * u,
        paddingHorizontal: 5 * u,
        borderRadius: 99,
        backgroundColor: c.badge,
        boxShadow: `0 0 0 ${2 * u}px ${ring}`,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Label size={10} color={c.white}>
        {n}
      </Label>
    </View>
  )
}

/** Tap to open, or press, slide to a tool and let go. In town it is the bag. */
export function ToolButton({ farm: f, nudge }: { farm: Farm; nudge?: Tool }) {
  const stage = useStage(),
    { u, height } = stage
  const town = useUi((s) => s.place) === 'town'
  const rail = useUi((s) => s.rail) && !town
  const down = useRef<{ t: number; x: number; y: number; slid: boolean } | null>(null)
  const held = !town && f.st.tool !== 'hand'
  const k: string = held ? f.st.tool : 'bag'
  const n = bagCount(f)
  const name = k === 'seed' ? seedName(f.st.sel) : NAMES[k]!
  const label = held
    ? `${name} in hand${k === 'water' ? `, ${f.st.water} of ${f.cap()} left` : ''}. Open tools`
    : `${town ? 'Bag' : 'Open tools'}${n ? `, ${n} in the bag` : ''}`
  useEffect(() => mark('tool', { x: 229, y: height / 2 - 33, w: 62, h: 66 }), [height])

  const open = () => setUi(town ? { sheet: { k: 'bag' } } : { rail: true })
  const at = (e: GestureResponderEvent) => ({
    x: e.nativeEvent.pageX / u,
    y: e.nativeEvent.pageY / u,
  })
  return (
    <View
      pointerEvents={rail ? 'none' : 'box-none'}
      accessibilityElementsHidden={rail}
      importantForAccessibility={rail ? 'no-hide-descendants' : 'auto'}
      style={{
        position: 'absolute',
        right: 8 * u,
        top: (height / 2 - 33) * u,
        opacity: rail ? 0 : 1,
      }}
    >
      <Bob on={!held && !rail && !!nudge}>
        <View
          testID="tool-button"
          accessible
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ expanded: rail }}
          accessibilityActions={[{ name: 'activate' }]}
          onAccessibilityAction={open}
          onAccessibilityTap={open}
          onStartShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={(e) => {
            down.current = { t: e.nativeEvent.timestamp, ...at(e), slid: false }
            // the rail opens under the finger; the bag in town waits for the finger to lift
            if (!town) open()
          }}
          onResponderMove={(e) => {
            const d = down.current
            if (!d || d.slid) return
            const p = at(e)
            d.slid = Math.hypot(p.x - d.x, p.y - d.y) > SLIDE
          }}
          onResponderRelease={(e) => {
            const d = down.current
            down.current = null
            if (town) return d && !d.slid ? open() : undefined
            if (!d?.slid || e.nativeEvent.timestamp - d.t < TAP_MS) return
            const p = at(e),
              picked = toolAt(railKeys(f), stage, p.x, p.y)
            if (picked) pickTool(picked)
          }}
          style={{
            width: 62 * u,
            height: 66 * u,
            borderRadius: 22 * u,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 4 * u,
            backgroundColor: held ? c.held : c.cream,
            boxShadow: `0 ${4 * u}px 0 ${held ? c.heldEdge : c.creamEdge}, 0 ${10 * u}px ${20 * u}px ${-8 * u}px ${c.drop}`,
          }}
        >
          <Icon k={k} farm={f} h={32} />
          <Label size={10.5} line={11} color={held ? c.white : c.tool}>
            {held ? name : town ? 'Bag' : 'Tools'}
          </Label>
          {!held && !!n && <Badge n={n} />}
        </View>
      </Bob>
    </View>
  )
}

/** The x beside the button while a tool is in hand. */
export function PutAway() {
  const { u, height } = useStage()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Put it away"
      onPress={() => hold('hand')}
      hitSlop={9 * u}
      style={{
        position: 'absolute',
        right: 58 * u,
        top: (height / 2 - 41) * u,
        width: 26 * u,
        height: 26 * u,
        borderRadius: 13 * u,
        backgroundColor: c.white,
        boxShadow: `0 ${2 * u}px 0 ${c.closeShade}`,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <ArtImage svg={hudIcons.close} />
    </Pressable>
  )
}

export function Rail({ farm: f, nudge }: { farm: Farm; nudge?: Tool }) {
  const stage = useStage(),
    { u } = stage
  const keys = railKeys(f),
    box = railBox(keys, stage),
    n = bagCount(f)
  return (
    <Animated.View
      entering={SlideInRight.duration(300)}
      style={{
        position: 'absolute',
        left: box.x * u,
        top: box.y * u,
        width: box.w * u,
        height: box.h * u,
        padding: RAIL.pad * u,
        gap: RAIL.gap * u,
        borderRadius: 24 * u,
        backgroundColor: c.cream,
        boxShadow: `0 ${4 * u}px 0 ${c.creamEdge}, 0 ${10 * u}px ${22 * u}px ${-8 * u}px ${c.drop}`,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close tools"
        onPress={() => setUi({ rail: false })}
        hitSlop={10 * u}
        style={{
          position: 'absolute',
          left: -22 * u,
          top: (box.h / 2 - 26) * u,
          width: 23 * u,
          height: 52 * u,
          borderTopLeftRadius: 15 * u,
          borderBottomLeftRadius: 15 * u,
          backgroundColor: c.cream,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ArtImage svg={hudIcons.railTab} />
      </Pressable>
      {keys.map((k: RailKey) => {
        const on = f.st.tool === k,
          name = NAMES[k]!,
          color = on ? c.white : k === 'bag' ? c.bagText : c.tool
        return (
          <Bob key={k} on={nudge === k && !on}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={k === 'bag' && n ? `Bag, ${n} items` : name}
              accessibilityState={k === 'bag' || k === 'build' ? {} : { selected: on }}
              onPress={() => pickTool(k)}
              style={({ pressed }) => ({
                height: RAIL.item * u,
                marginBottom: k === 'bag' && keys.length > 1 ? RAIL.under * u : 0,
                borderRadius: 16 * u,
                alignItems: 'center',
                justifyContent: 'center',
                gap: 3 * u,
                backgroundColor: on ? c.held : k === 'bag' ? c.bag : undefined,
                boxShadow: on ? `inset 0 ${-3 * u}px 0 ${c.heldEdge}` : undefined,
                transform: [{ scale: pressed ? 0.94 : 1 }],
              })}
            >
              <Icon k={k} farm={f} h={26} />
              <Label size={10} line={11} color={color}>
                {name}
              </Label>
              {k === 'bag' && !!n && <Badge n={n} size={18} ring={c.badgeRing} />}
            </Pressable>
          </Bob>
        )
      })}
      {keys.length > 1 && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 20 * u,
            right: 20 * u,
            top: (RAIL.pad + RAIL.item + 6) * u,
            height: 2 * u,
            borderRadius: 2 * u,
            backgroundColor: c.divider,
          }}
        />
      )}
    </Animated.View>
  )
}

const TIPS: Record<string, string> = {
  hoe: 'Drag to dig. Tap Hoe again to put it away.',
  water: 'Drag over your crops. Tap Water again to put it away.',
  axe: 'Drag over stumps to chop them. Tap Axe again to put it away.',
  pick: 'Drag over stones to break them. Tap Pickaxe again to put it away.',
}
const TIP_MS = 4000

const tipBox = (u: number, bottom: number) =>
  ({
    position: 'absolute',
    left: 10 * u,
    maxWidth: 226 * u,
    bottom: bottom * u,
    minHeight: 30 * u,
    borderRadius: 12 * u,
    backgroundColor: c.tip,
  }) as const

/** How the tool works, gone after four seconds. */
function TextTip({ text, bottom }: { text: string; bottom: number }) {
  const { u } = useStage()
  const [on, setOn] = useState(true)
  useEffect(() => {
    const t = setTimeout(() => setOn(false), TIP_MS)
    return () => clearTimeout(t)
  }, [])
  if (!on) return null
  return (
    <Animated.View
      entering={FadeIn.duration(280)}
      exiting={FadeOut.duration(600)}
      pointerEvents="none"
      accessible
      accessibilityLabel={text}
      style={[tipBox(u, bottom), { paddingVertical: 6 * u, paddingHorizontal: 11 * u }]}
    >
      <Label size={10.5} weight={600} line={14} color={c.white}>
        {text}
      </Label>
    </Animated.View>
  )
}

function Seeds({ farm: f, bottom }: { farm: Farm; bottom: number }) {
  const { u } = useStage()
  const { sel, seeds } = f.st
  const gone = sel !== 'mixed' && !seeds[sel]
  useEffect(() => {
    if (!gone) return
    const next = (PA.ORDER as string[]).find((k) => f.st.seeds[k] && f.canPlant(k)) ?? 'mixed'
    run((g) => void (g.st.sel = next))
  }, [gone, f])
  return (
    <View style={[tipBox(u, bottom), { height: 42 * u }]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ alignItems: 'center', gap: 6 * u, paddingHorizontal: 6 * u }}
      >
        {seedKeys(f, PA.ORDER).map((k) => {
          const on = k === sel,
            n = f.st.seeds[k] ?? 0,
            late = !f.canPlant(k)
          return (
            <Pressable
              key={k}
              accessibilityRole="button"
              accessibilityLabel={`Hold ${PA.C[k]!.name} seeds, ${n} left${late ? ', out of season' : ''}`}
              accessibilityState={{ selected: on }}
              onPress={() =>
                run((g) => {
                  g.st.sel = k
                  g.st.tool = 'seed'
                })
              }
              hitSlop={{ top: 6 * u, bottom: 6 * u }}
              style={{
                height: 32 * u,
                minWidth: 44 * u,
                paddingHorizontal: 6 * u,
                borderRadius: 9 * u,
                borderWidth: 2 * u,
                borderColor: on ? c.seedOn : 'transparent',
                backgroundColor: on ? c.white : c.seed,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4 * u,
                opacity: !n || late ? 0.5 : 1,
              }}
            >
              <ArtImage svg={PA.packet(k, 20)} size={20} />
              <Label size={10.5}>{n}</Label>
              {late && (
                <View
                  style={{
                    position: 'absolute',
                    right: -3 * u,
                    top: -4 * u,
                    borderRadius: 99,
                    backgroundColor: c.white,
                  }}
                >
                  <ArtImage svg={PA.sIc(PA.C[k]!.s[0], 13)} size={13} />
                </View>
              )}
            </Pressable>
          )
        })}
      </ScrollView>
    </View>
  )
}

/** Under a held tool: the seeds to choose from, or how it works (not while the guide is talking). */
export function Tip({ farm: f, guide, bottom }: { farm: Farm; guide: boolean; bottom: number }) {
  const { tool } = f.st
  if (tool === 'seed') return <Seeds farm={f} bottom={bottom} />
  const text = TIPS[tool]
  return text && !guide ? <TextTip key={tool} text={text} bottom={bottom} /> : null
}
