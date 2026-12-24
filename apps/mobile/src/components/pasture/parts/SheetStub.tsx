import type { ComponentProps } from 'react'
import { Text, View } from 'react-native'
import { rubik, stageColors as sc } from '../../../theme/pasture/stage'
import { useStage } from '../stage'
import { Sheet } from './Sheet'

/** An empty sheet until its card fills it. Delete this file with the last stub. */
export function SheetStub({
  name,
  ...sheet
}: { name: string } & Omit<ComponentProps<typeof Sheet>, 'label' | 'children'>) {
  const { u } = useStage()
  return (
    <Sheet {...sheet} label={name}>
      <View testID={`slot-${name}`} style={{ paddingTop: 60 * u, alignItems: 'center' }}>
        <Text style={{ fontFamily: rubik[800], fontSize: 18 * u, color: sc.title }}>{name}</Text>
        <Text style={{ fontFamily: rubik[600], fontSize: 10.5 * u, color: sc.body }}>
          We are still building this part.
        </Text>
      </View>
    </Sheet>
  )
}
