import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import { newKey, PA, total, worth, type Tool } from '@biblemates/pasture'
import { AXE, HOE, sheetColors as c } from '../../../theme/pasture/sheets'
import { stageColors as sc } from '../../../theme/pasture/stage'
import { BigButton } from '../parts/BigButton'
import { Coin } from '../parts/Coin'
import { OutlinedTitle } from '../../ui/OutlinedTitle'
import { SoftScroll } from '../../ui/SoftScroll'
import { Sheet } from '../parts/Sheet'
import { useStage } from '../stage'
import { close, farm, run, setUi, useFarm, useUi } from '../store'
import { bagItems, isHeld, type Item } from './bag'
import { announce, Art, T, tell } from './common'

const TABS = [
  { k: 'all', label: 'All' },
  { k: 'seed', label: 'Seeds' },
  { k: 'crop', label: 'Harvest' },
  { k: 'decor', label: 'Decor' },
  { k: 'mat', label: 'Supplies' },
  { k: 'tool', label: 'Tools' },
] as const
type TabKey = (typeof TABS)[number]['k']
const SORTS = ['Type', 'Most', 'Value']
const NONE: Partial<Record<TabKey, [string, string]>> = {
  seed: ['No seeds yet', 'Barnaby sells them in town.'],
  crop: ['Nothing picked yet', 'Ripe crops land here when you pick them.'],
  decor: ['No decorations yet', 'Lydia sells them in town.'],
  mat: ['No supplies yet', 'Chop dead trees and break stones.'],
}

function tabArt(k: TabKey, hoe: boolean) {
  if (k === 'all') return PA.bagIc(24)
  if (k === 'seed') return PA.packet('wheat', 19)
  if (k === 'crop') return PA.produce('carrot', 24)
  if (k === 'decor') return PA.decor('flowers', 19)
  if (k === 'mat') return PA.mat('wood', 24)
  return hoe ? HOE : AXE
}

const id = (x: Item) => newKey(x.t, x.k)

/** Out of the bag and into the hand. */
function takeOut(x: Item) {
  close('sheet')
  if (x.t === 'decor') {
    const { st } = farm()
    if (st.g < 99) return
    run((f) => {
      f.st.own.build = 1
      f.st.tool = 'hand'
    })
    return setUi({ build: { mode: 'place', k: x.k, cat: PA.D[x.k].cat ?? 0 }, rail: false })
  }
  run((f) => {
    if (x.t === 'seed') f.st.sel = x.k
    f.st.tool = (x.t === 'seed' ? 'seed' : x.k) as Tool
  })
  if (x.t === 'seed') tell(`${x.name} seeds in hand. Drag across turned soil.`)
}
const putAway = () => {
  close('sheet')
  run((f) => void (f.st.tool = 'hand'))
}
const boxEverything = () => {
  run((f) => f.boxAll())
  close('sheet')
  tell('In the market box. Barnaby collects it tonight, coins at dawn.', 4200)
}

/** The bag, on tab `tab` if one is asked for. */
export function BagSheet({ open, tab }: { open: boolean; tab?: number }) {
  const { u } = useStage()
  const f = useFarm()
  const town = useUi((s) => s.place) === 'town'
  const [on, setOn] = useState<TabKey>(TABS[tab ?? 0].k)
  const [sort, setSort] = useState(0)
  const [chosen, setChosen] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  // what was new as the bag opened stays marked until it is opened again
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set())
  const [was, setWas] = useState(false)
  if (open !== was) {
    setWas(open)
    setNote(null)
    if (open) {
      const now = bagItems(f).filter((x) => f.newOf(x.t, x.k))
      setFresh(new Set(now.map(id)))
      // never behind the tab it was left on
      if (tab !== undefined || now.length) setOn(TABS[tab ?? 0].k)
    }
  }
  const unseen = f.newCount() > 0
  useEffect(() => {
    if (open && unseen) run((g) => void (g.st.news = {}))
  }, [open, unseen])

  let list = bagItems(f).filter(
    (x) => on === 'all' || x.t === on || (on === 'crop' && x.t === 'food'),
  )
  if (sort === 1) list = [...list].sort((a, b) => b.n - a.n)
  if (sort === 2) list = [...list].sort((a, b) => b.v - a.v)
  list = [...list.filter((x) => fresh.has(id(x))), ...list.filter((x) => !fresh.has(id(x)))]
  const pick = list.find((x) => id(x) === chosen) ?? list.find((x) => isHeld(f, x)) ?? list[0]
  const n = list.reduce((a, x) => a + (x.t === 'tool' ? 0 : x.n), 0)
  const empties = Math.max(24, Math.ceil((list.length + 4) / 4) * 4) - list.length
  const cell = { width: 61 * u, height: 78 * u, borderRadius: 16 * u }

  const change = (next: () => void) => {
    setNote(null)
    next()
  }
  const tellNote = (text: string) => {
    setNote(text)
    announce(text)
  }
  const eat = (k: string) => {
    if (!run((f) => f.eat(k)).ok) return tellNote('You are already full of energy')
    setNote(null)
    announce(`${farm().st.en} of ${farm().maxEnergy()} energy`)
  }
  const box = (k: string, count: number) => {
    run((f) => f.boxMove(k, count))
    tellNote(`${count} in the box, sells at dawn`)
  }

  return (
    <Sheet
      open={open}
      height={609}
      gap={26}
      color={sc.bag}
      light
      closeAt={{ right: 18, top: 22 }}
      label="Your bag"
    >
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 0,
          height: 126 * u,
          experimental_backgroundImage: `linear-gradient(${c.leatherTop}, ${c.leatherLow})`,
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: 8 * u,
          right: 8 * u,
          top: 8 * u,
          height: 160 * u,
          borderWidth: 2 * u,
          borderStyle: 'dashed',
          borderColor: c.stitch,
          borderRadius: 16 * u,
          opacity: 0.7,
        }}
      />
      <OutlinedTitle size={23} style={{ position: 'absolute', left: 20 * u, top: 25.75 * u }}>
        YOUR BAG
      </OutlinedTitle>
      <View
        accessibilityRole="tablist"
        style={{
          position: 'absolute',
          left: 8 * u,
          right: 8 * u,
          top: 68 * u,
          height: 58 * u,
          flexDirection: 'row',
          alignItems: 'flex-end',
          gap: 3 * u,
          zIndex: 1,
        }}
      >
        {TABS.map(({ k, label }) => (
          <Pressable
            key={k}
            onPress={() => change(() => setOn(k))}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: k === on }}
            style={{
              flex: 1,
              height: (k === on ? 58 : 50) * u,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 2 * u,
              borderTopLeftRadius: 14 * u,
              borderTopRightRadius: 14 * u,
              backgroundColor: k === on ? c.bag : c.tab,
            }}
          >
            <Art svg={tabArt(k, !!f.st.own.hoe)} h={22} />
            <T line s={9} w={700} color={k === on ? c.title : c.tabInk}>
              {label}
            </T>
          </Pressable>
        ))}
      </View>
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 126 * u,
          bottom: 0,
          backgroundColor: c.bag,
        }}
      >
        <View
          style={{
            height: 28 * u,
            marginTop: 10 * u,
            marginLeft: 16 * u,
            marginRight: 12 * u,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <T s={11} color={c.body}>
            {note ??
              (on === 'tool' ? 'What you carry' : `${n} item${n === 1 ? '' : 's'}, no limit`)}
          </T>
          {on === 'crop' && total(f.st.bag) > 0 ? (
            <Chip label={`Box everything, ${worth(f.st.bag)} coins`} onPress={boxEverything}>
              <T s={10.5} w={700} color={c.chipInk}>
                Box everything
              </T>
              <Coin size={13} />
              <T s={10.5} w={700} color={c.chipInk}>
                {worth(f.st.bag)}
              </T>
            </Chip>
          ) : on === 'tool' ? null : (
            <Chip
              label={`Sort: ${SORTS[sort]}`}
              onPress={() => change(() => setSort((sort + 1) % 3))}
            >
              <T s={10.5} w={700} color={c.chipInk}>{`Sort: ${SORTS[sort]}`}</T>
            </Chip>
          )}
        </View>
        <SoftScroll
          color={c.bag}
          style={{ marginTop: 8 * u, marginBottom: 132 * u }}
          contentContainerStyle={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 9 * u,
            paddingTop: 3 * u,
            paddingHorizontal: 14 * u,
            paddingBottom: 14 * u,
          }}
          showsVerticalScrollIndicator={false}
        >
          {list.map((x) => {
            const sel = x === pick,
              held = isHeld(f, x),
              isNew = fresh.has(id(x))
            return (
              <Pressable
                key={id(x)}
                onPress={() => change(() => setChosen(id(x)))}
                accessibilityRole="button"
                accessibilityLabel={`${x.name}${x.t === 'seed' ? ' seeds' : ''}${x.t === 'tool' ? '' : `, ${x.n}`}${isNew ? ', new' : ''}${held ? ', in hand' : ''}`}
                accessibilityState={{ selected: sel }}
                style={[
                  cell,
                  {
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                    gap: 4 * u,
                    paddingBottom: 8 * u,
                    backgroundColor: c.white,
                    boxShadow: sel
                      ? `0 0 0 ${3 * u}px ${c.picked}, 0 ${3 * u}px 0 ${c.pickedEdge}`
                      : `0 ${2 * u}px 0 ${c.cellEdge}`,
                  },
                ]}
              >
                <Art svg={x.svg} h={40} />
                <T
                  s={9.5}
                  color={c.cellInk}
                  style={{ textAlign: 'center', lineHeight: 11 * u, paddingHorizontal: 2 * u }}
                >
                  {x.name}
                </T>
                {x.t !== 'tool' && (
                  <View
                    style={{
                      position: 'absolute',
                      right: 5 * u,
                      top: 5 * u,
                      minWidth: 19 * u,
                      height: 19 * u,
                      paddingHorizontal: 5 * u,
                      borderRadius: 10 * u,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: c.chipInk,
                    }}
                  >
                    <T s={10} w={700} color={c.white}>
                      {x.n}
                    </T>
                  </View>
                )}
                {isNew && (
                  <View
                    style={{
                      position: 'absolute',
                      left: 5 * u,
                      top: 6 * u,
                      paddingHorizontal: 4 * u,
                      paddingVertical: 1.5 * u,
                      borderRadius: 8 * u,
                      backgroundColor: c.fresh,
                    }}
                  >
                    <T s={8} w={700} color={c.white}>
                      New
                    </T>
                  </View>
                )}
                {held && (
                  <View
                    style={{
                      position: 'absolute',
                      left: 6 * u,
                      top: (isNew ? 24 : 6) * u,
                      width: 10 * u,
                      height: 10 * u,
                      borderRadius: 5 * u,
                      backgroundColor: c.held,
                      boxShadow: `0 0 0 ${2 * u}px ${c.white}`,
                    }}
                  />
                )}
              </Pressable>
            )
          })}
          {Array.from({ length: empties }, (_, i) => (
            <View
              key={i}
              testID="bag-empty-slot"
              style={[
                cell,
                { backgroundColor: c.empty, boxShadow: `inset 0 ${2 * u}px 0 ${c.emptyEdge}` },
              ]}
            />
          ))}
        </SoftScroll>
        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: 132 * u,
            paddingTop: 14 * u,
            paddingHorizontal: 16 * u,
            borderTopLeftRadius: 22 * u,
            borderTopRightRadius: 22 * u,
            backgroundColor: c.white,
            boxShadow: `0 ${-6 * u}px ${18 * u}px ${-8 * u}px ${c.footShadow}`,
          }}
        >
          {pick ? (
            <>
              <View
                style={{
                  height: 44 * u,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12 * u,
                }}
              >
                <Art svg={pick.svg} h={42} />
                <View style={{ flex: 1 }}>
                  <T s={14} w={700}>
                    {pick.name}
                    {pick.t === 'seed' ? ' seeds' : ''}
                  </T>
                  <T s={10.5} color={c.body} style={{ lineHeight: 14 * u }}>
                    {pick.d}
                  </T>
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 9 * u, marginTop: 10 * u }}>
                <Actions x={pick} town={town} held={isHeld(f, pick)} onEat={eat} onBox={box} />
              </View>
            </>
          ) : (
            <View style={{ alignItems: 'center', paddingTop: 16 * u, gap: 4 * u }}>
              <T s={14} w={700}>
                {NONE[on]?.[0] ?? 'Your bag is empty'}
              </T>
              <T s={10.5} color={c.body}>
                {NONE[on]?.[1] ?? ''}
              </T>
            </View>
          )}
        </View>
      </View>
    </Sheet>
  )
}

function Actions({
  x,
  town,
  held,
  onEat,
  onBox,
}: {
  x: Item
  town: boolean
  held: boolean
  onEat: (k: string) => void
  onBox: (k: string, n: number) => void
}) {
  const { u } = useStage()
  const wide = { flex: 1, minHeight: 40 * u }
  const off = (label: string) => (
    <BigButton label={label} disabled onPress={() => {}} style={wide} />
  )
  const second = (label: string, onPress: () => void) => (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        wide,
        {
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 14 * u,
          backgroundColor: c.chip,
          boxShadow: `0 ${(pressed ? 1 : 4) * u}px 0 ${c.chipEdge}`,
          transform: [{ translateY: pressed ? 3 * u : 0 }],
        },
      ]}
    >
      <T s={13} w={700} color={c.chipInk}>
        {label}
      </T>
    </Pressable>
  )
  if (x.t === 'mat') return off('Used for building')
  if (x.t === 'food')
    return <BigButton label="Eat · +30 energy" onPress={() => onEat(x.k)} style={wide} />
  if (x.t === 'crop') {
    const eat = PA.C[x.k].eat
    return (
      <>
        {!!eat && second(`Eat +${eat}`, () => onEat(x.k))}
        {second('Box 1', () => onBox(x.k, 1))}
        <BigButton label={`Box all ${x.n}`} onPress={() => onBox(x.k, x.n)} style={wide} />
      </>
    )
  }
  if (town) return off('Use it at home')
  if (held) return second('Put away', putAway)
  const label =
    x.t === 'tool' ? 'Pick up' : x.t === 'seed' ? 'Take out to plant' : 'Take out to place'
  return <BigButton label={label} onPress={() => takeOut(x)} style={wide} />
}

function Chip({
  label,
  onPress,
  children,
}: {
  label: string
  onPress: () => void
  children: React.ReactNode
}) {
  const { u } = useStage()
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8 * u}
      style={({ pressed }) => ({
        height: 28 * u,
        paddingHorizontal: 11 * u,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5 * u,
        borderRadius: 14 * u,
        backgroundColor: c.chip,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      {children}
    </Pressable>
  )
}
