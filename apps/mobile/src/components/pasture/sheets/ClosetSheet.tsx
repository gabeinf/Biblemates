import { useState } from 'react'
import { sheepColors } from '../../../theme/sheep'
import { Closet, useCloset } from '../../Closet'
import { Sheet } from '../parts/Sheet'
import { canRide, close, travel, useUi } from '../store'

const leave = () => close('sheet')
/** Out of the house and onto the cart. */
const ride = () => {
  close('room')
  travel('town')
}

/** The wardrobe at home. Every visit starts from what the sheep really wears. */
export function ClosetSheet({ open }: { open: boolean }) {
  const [visit, setVisit] = useState({ open, n: 0 })
  if (open !== visit.open) setVisit({ open, n: visit.n + (open ? 1 : 0) })
  return <Visit key={visit.n} open={open} />
}

function Visit({ open }: { open: boolean }) {
  const closet = useCloset(leave, open)
  const can = useUi(canRide)
  const shut = useUi((s) => s.shut)
  return (
    <Sheet
      open={open}
      height={617}
      label="Your closet"
      color={sheepColors.sky}
      onClose={closet.close}
    >
      <Closet closet={closet} inSheet ride={can ? ride : undefined} shut={shut} />
    </Sheet>
  )
}
