/** Web has no Rive runtime: the pfp is its fallback, the initial on the ring. Native: SheepPfp.native.tsx. */
import type { SheepLook } from '../lib/sheepLook'

export { PfpFrame as SheepPfp } from './PfpFrame'
export const warmSheep = async (_looks?: readonly SheepLook[]): Promise<void> => undefined
