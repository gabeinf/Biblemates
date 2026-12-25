import { useState } from 'react'
import { sheepColors } from '../../../theme/sheep'
import { Closet, useCloset } from '../../Closet'
import { Sheet } from '../parts/Sheet'
import { close } from '../store'

const leave = () => close('sheet')

/** The wardrobe at home. Every visit starts from what the sheep really wears. */
export function ClosetSheet({ open }: { open: boolean }) {
  const [visit, setVisit] = useState({ open, n: 0 })
  if (open !== visit.open) setVisit({ open, n: visit.n + (open ? 1 : 0) })
  return <Visit key={visit.n} open={open} />
}

function Visit({ open }: { open: boolean }) {
  const closet = useCloset(leave, open)
  return (
    <Sheet
      open={open}
      height={617}
      label="Your closet"
      color={sheepColors.sky}
      onClose={closet.close}
    >
      <Closet closet={closet} inSheet />
    </Sheet>
  )
}
