import { SvgXml } from 'react-native-svg'
import { TAB_SVG } from '../../theme/tab-icons'

export type TabIconName = keyof typeof TAB_SVG

export function TabIcon({ name }: { name: TabIconName }) {
  return <SvgXml xml={TAB_SVG[name]} width={29} height={27} />
}
