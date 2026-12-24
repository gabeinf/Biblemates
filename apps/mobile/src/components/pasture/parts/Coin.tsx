import { PA } from '@biblemates/pasture'
import { ArtImage } from './ArtImage'
import { ArtView } from './ArtView'

/** The silver coin. `spin` turns it, on its own canvas: for one coin at a time, a flight of them belongs in one canvas. */
export function Coin({ size = 14, spin }: { size?: number; spin?: boolean }) {
  return spin ? (
    <ArtView svg={PA.coin(40, 'spin')} clip="coin/spin" width={size} />
  ) : (
    <ArtImage svg={PA.coin(40)} size={size} />
  )
}
