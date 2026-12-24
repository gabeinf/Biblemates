import { SheetStub } from '../parts/SheetStub'

/** Rebuild the house (barn) or the well. Card 7. */
export function RebuildSheet({ open }: { open: boolean; what: 'barn' | 'well' }) {
  return <SheetStub open={open} name="Rebuild" height={470} />
}
