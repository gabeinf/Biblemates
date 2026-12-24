import { stageColors as sc } from '../../../theme/pasture/stage'
import { SheetStub } from '../parts/SheetStub'

/** The bag, on tab `tab` if one is asked for. Card 7. */
export function BagSheet({ open }: { open: boolean; tab?: number }) {
  return (
    <SheetStub
      open={open}
      name="Your bag"
      height={609}
      gap={26}
      color={sc.bag}
      light
      closeAt={{ right: 18, top: 22 }}
    />
  )
}
