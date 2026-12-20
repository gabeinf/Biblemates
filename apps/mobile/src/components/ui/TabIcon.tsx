import { SvgXml } from 'react-native-svg'
import { TAB_SVG } from '../../theme/tab-icons'

export type TabIconName = keyof typeof TAB_SVG

export function TabIcon({ name, width, height }: { name: TabIconName; width: number; height: number }) {
  return <SvgXml xml={TAB_SVG[name]} width={width} height={height} />
}
