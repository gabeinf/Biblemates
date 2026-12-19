import { useWindowDimensions } from 'react-native'

/** The Quests reference is drawn on a 299 px wide frame. Multiply every reference px by `u`. */
export const DESIGN_WIDTH = 299

export const useDesignScale = () => useWindowDimensions().width / DESIGN_WIDTH
