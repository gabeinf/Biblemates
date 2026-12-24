/** How the house or the well moves while it is rebuilt. world/ground/Sprite reads these. */
import { makeMutable } from 'react-native-reanimated'

/** The sprite being built on: 'home', 'well' or ''. */
export const building = makeMutable('')
/** Sideways jolt while the hammers work, in design px. */
export const shake = makeMutable(0)
/** 0 squashed to 1 standing, once it is built. */
export const rise = makeMutable(1)
