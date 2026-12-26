import type { ReactNode } from 'react'
import { View } from 'react-native'
import { useDesignScale } from '../hooks/use-design-scale'
import { ringColor, type SheepLook } from '../lib/sheepLook'
import { sheepColors } from '../theme/sheep'
import { Txt } from './quests/parts'

export type SheepPfpProps = {
  look: SheepLook
  /** Diameter in pt. */
  size: number
  /** Backdrop colour; the look's own ring by default. */
  ring?: string
  /** Whose picture it is, for the fallback initial; the sheep's name by default. */
  name?: string
}

/** The round backdrop of a pfp. `children` null: plain, a sheep is on its way. Left out (web, failed load): the first initial. */
export function PfpFrame({
  look,
  size,
  ring,
  name,
  children,
}: SheepPfpProps & { children?: ReactNode }) {
  const u = useDesignScale()
  return (
    <View
      testID="sheep-pfp"
      pointerEvents="none"
      accessibilityLabel={`${look.name}, a sheep`}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: 'hidden',
        backgroundColor: ring ?? ringColor(look.ring),
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {children !== undefined ? (
        children
      ) : (
        <Txt
          testID="pfp-initial"
          size={(size / u) * 0.5}
          weight={700}
          color={sheepColors.ink}
          maxFontSizeMultiplier={1}
        >
          {([...(name || look.name).trim()][0] ?? '').toUpperCase()}
        </Txt>
      )}
    </View>
  )
}
