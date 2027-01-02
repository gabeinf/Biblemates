import { Linking, Platform } from 'react-native'
import type { PushState } from '../../services/notifications'
import { GREEN, PlateButton } from '../circle/parts'
import { Row } from './parts'

const PHONE = Platform.OS === 'ios' ? 'iPhone' : 'phone'
const WORDS: Record<PushState, string> = {
  checking: 'Checking…',
  on: 'On',
  off: `Off in ${PHONE} Settings`,
  ask: 'Off',
  lost: 'Not connected',
}

/** Whether a notification can reach this phone, as it is, and the way to change it. */
export function PushLine({ state, onAsk }: { state: PushState; onAsk: () => void }) {
  return (
    <>
      <Row label="This phone" value={WORDS[state]} />
      {state === 'off' && (
        <PlateButton
          {...GREEN}
          label={`Open ${PHONE} Settings`}
          onPress={() => Linking.openSettings().catch(() => {})}
        />
      )}
      {state === 'ask' && <PlateButton {...GREEN} label="Turn on" onPress={onAsk} />}
      {state === 'lost' && <PlateButton {...GREEN} label="Try again" onPress={onAsk} />}
    </>
  )
}
