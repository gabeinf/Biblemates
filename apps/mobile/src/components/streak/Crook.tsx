import Svg, { G, Path } from 'react-native-svg'
import { st } from '../../theme/streak'

/** The shepherd's crook (lab t4), `size` tall. */
export const Crook = ({ size }: { size: number }) => (
  <Svg width={(size * 150) / 200} height={size} viewBox="0 0 150 200" accessible={false}>
    <G fill="none" strokeLinecap="round" strokeLinejoin="round" transform="rotate(-24 75 95)">
      <G transform="translate(-30 -8)">
        <Path d="M72 180V66a38 38 0 0 1 76 0v12" stroke={st.crookOutline} strokeWidth={37} />
        <Path d="M72 180V66a38 38 0 0 1 76 0v12" stroke={st.crook} strokeWidth={27} />
        <Path d="M64 170V66a46 46 0 0 1 46-46" stroke={st.crookLight} strokeWidth={8} />
      </G>
    </G>
  </Svg>
)
