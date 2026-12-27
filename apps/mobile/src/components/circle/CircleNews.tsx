import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { usePathname, useRouter } from 'expo-router'
import { useQueryClient } from '@tanstack/react-query'
import { refreshCircle, useCircleNews, useMyCircle, useNewsSeen } from '../../hooks/queries'
import { useDesignScale } from '../../hooks/use-design-scale'
import { TABS, useHeld, useHold } from '../../lib/moments'
import { busy, useUi } from '../pasture/store'
import { Panel } from './Panel'
import { GREEN, PlateButton, QUIET } from './parts'

/**
 * "You are no longer in this circle." and "You now look after the circle.", each told once, over a tab, when nothing else has the
 * screen. `blocked`: the notification question does.
 */
export function CircleNews({ blocked }: { blocked: boolean }) {
  const u = useDesignScale()
  const router = useRouter()
  const pathname = usePathname()
  const qc = useQueryClient()
  const circle = useMyCircle().data
  const news = useCircleNews().data ?? null
  const seen = useNewsSeen()
  const held = useHeld()
  const farmBusy = useUi(busy)
  // What the device knows of the circle is older than the news.
  useEffect(() => {
    if (news) refreshCircle(qc)
  }, [news, qc])

  const stands = news === 'removed' ? circle === null : news === 'owner' && !!circle
  const due =
    stands && !blocked && TABS.includes(pathname) && !(pathname === '/pasture' && farmBusy)
  const [open, setOpen] = useState(false)
  if (due && !open && !held) setOpen(true)
  if (!due && open) setOpen(false)
  useHold(open)

  const close = () => seen.mutate()
  const go = (start: 'create' | 'join') => () => {
    close()
    router.navigate({ pathname: '/circle', params: { start } })
  }
  // its words stay while it fades out
  const [shown, setShown] = useState(news)
  if (news && news !== shown) setShown(news)
  const removed = shown === 'removed'
  return (
    <Panel
      id="news"
      title={removed ? 'You are no longer in this circle.' : 'You now look after the circle.'}
      visible={open}
      onClose={close}
    >
      <View style={{ gap: 9 * u, paddingBottom: 3 * u }}>
        {removed && (
          <>
            <PlateButton {...GREEN} label="Start a circle" onPress={go('create')} />
            <PlateButton {...GREEN} label="Join another" onPress={go('join')} />
          </>
        )}
        <PlateButton {...QUIET} label="Close" onPress={close} />
      </View>
    </Panel>
  )
}
