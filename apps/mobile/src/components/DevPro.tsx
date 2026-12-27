/** Development only: what the app takes for the player's subscription. Required under __DEV__, so no release has it. */
import { useState } from 'react'
import { Pressable } from 'react-native'
import { getDevPro, setDevPro, type DevPro as Mode } from '../lib/pro'
import { hudColors as c } from '../theme/pasture/hud'
import { Txt } from './quests/parts'

const NEXT: Record<Mode, Mode> = { real: 'on', on: 'off', off: 'real' }

export function DevPro() {
  const [mode, setMode] = useState(getDevPro)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Pro: ${mode}`}
      onPress={() => {
        setMode(NEXT[mode])
        setDevPro(NEXT[mode])
      }}
      style={{
        alignSelf: 'flex-start',
        minHeight: 30,
        justifyContent: 'center',
        paddingHorizontal: 10,
        borderRadius: 8,
        backgroundColor: c.bag,
      }}
    >
      <Txt size={10.5} weight={600} color={c.bagText}>
        Pro: {mode}
      </Txt>
    </Pressable>
  )
}
