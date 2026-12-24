import { stageColors as sc } from '../../../theme/pasture/stage'
import type { ShopKey } from '../store'
import { SheetStub } from '../parts/SheetStub'

/** The five shops and our story. `seed` opens on that seed's detail. Card 8. */
export function ShopSheet({ open }: { open: boolean; shop: ShopKey; seed?: string }) {
  return <SheetStub open={open} name="Shop" height={617} color={sc.shop} light />
}
