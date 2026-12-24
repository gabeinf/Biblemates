import { StyleSheet, Text, View } from 'react-native'
import { useDerivedValue } from 'react-native-reanimated'
import { Canvas, createPicture, Picture, Skia } from '@shopify/react-native-skia'
import { drawArt, PA, pose, scenery } from '@biblemates/pasture'
import { rubik, stageColors as sc } from '../../theme/pasture/stage'
import { clip, drawing } from './art'
import { ArtImage } from './parts/ArtImage'
import { ArtView } from './parts/ArtView'
import { BigButton } from './parts/BigButton'
import { Coin } from './parts/Coin'
import { OutlinedTitle } from './parts/OutlinedTitle'
import { useStage } from './stage'
import { clock } from './store'

/** Clip key, drawing, width and height in design px. */
const MOVING: [string, string, number, number][] = [
  ['plant/wheat/3', PA.plantSvg('wheat', 3), 56, 63],
  ['plant/pumpkin/3', PA.plantSvg('pumpkin', 3), 56, 63],
  ['plant/carrot/3', PA.plantSvg('carrot', 3), 40, 45],
  ['walker/sheep2/wk', scenery.qsvg(2), 66, 51],
  ['walker/barnaby/wk', PA.mini(), 66, 62],
  ['walker/sheep3/zz', scenery.qsvg(3), 66, 51],
  ['walker/zeke/gz', PA.critter.kid(), 66, 51],
  ['portrait/dk/talk', PA.portrait.dk({ cls: 'talk' }), 66, 66],
  ['portrait/beav/idle', PA.portrait.beav(), 66, 66],
  ['hen/ginger/happy', PA.henP('ginger', { cls: 'happy' }), 66, 66],
  ['cart/crops', PA.cart(), 72, 43],
  ['fountain', PA.fountain(), 66, 50],
  ['house/painted', PA.house(1), 66, 66],
  ['shop/smith', PA.front('smith'), 64, 66],
  ['coin/spin', PA.coin(40, 'spin'), 40, 40],
  ['pond', PA.pond(), 70, 30],
]
/** Drawing and width. */
const STILL: [string, number][] = [
  [PA.can(5, 8, 34), 34],
  [PA.decor('pool', 40), 40],
  [PA.packet('grapes', 30), 30],
  [PA.sign('bakery', 0, 2), 46],
  [PA.produce('kale', 34), 34],
  [PA.deadTree(1), 34],
]
const COLS = 4,
  CELL_W = 74,
  CELL_H = 84,
  TOP = 60

/** The art kit check, `?scene=art`: every kind of drawing, moving and still, on a device. Development builds only. */
export default function ArtCheck() {
  const { u, width, height, top } = useStage()
  const cells = MOVING.map(([key, svg, w, h], i) => ({
    art: { ...drawing(svg), w, h },
    motion: clip(key),
    x: 2 + (i % COLS) * CELL_W + (CELL_W - w) / 2,
    y: top + TOP + Math.floor(i / COLS) * CELL_H + CELL_H - 14 - h,
  }))
  const picture = useDerivedValue(() =>
    createPicture(
      (c) => {
        'worklet'
        c.scale(u, u)
        for (const cell of cells) {
          c.save()
          c.translate(cell.x, cell.y)
          drawArt(Skia, c, cell.art, pose(cell.motion, clock.value))
          c.restore()
        }
      },
      { width: width * u, height: height * u },
    ),
  )
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: sc.grass }]} testID="art-check">
      <Canvas style={StyleSheet.absoluteFill}>
        <Picture picture={picture} />
      </Canvas>
      <View style={{ paddingTop: (top + 14) * u, alignItems: 'center' }}>
        <OutlinedTitle size={30}>GOOD MORNING!</OutlinedTitle>
      </View>
      {MOVING.map(([key], i) => (
        <Text
          key={key}
          style={{
            position: 'absolute',
            left: (2 + (i % COLS) * CELL_W) * u,
            top: (top + TOP + (Math.floor(i / COLS) + 1) * CELL_H - 12) * u,
            width: CELL_W * u,
            textAlign: 'center',
            fontFamily: rubik[600],
            fontSize: 7 * u,
            color: sc.title,
          }}
        >
          {key}
        </Text>
      ))}
      <View
        style={{
          position: 'absolute',
          top: (top + TOP + 4 * CELL_H + 8) * u,
          left: 8 * u,
          right: 8 * u,
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10 * u,
        }}
      >
        {STILL.map(([svg, size], i) => (
          <ArtImage key={i} svg={svg} size={size} />
        ))}
        <Coin size={18} />
        <ArtView svg={PA.bigPiece('spring')} clip="piece/spring" width={56} />
        <BigButton label="Put everything in" onPress={() => undefined} />
      </View>
    </View>
  )
}
