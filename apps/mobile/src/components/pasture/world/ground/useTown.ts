import { useMemo } from 'react'
import { useFarm } from '../../store'
import { townOf, type Town } from './town'

/** The farm as plain values: a new object only when something drawn here has changed. */
export function useTown(): Town {
  const key = useFarm((f) => JSON.stringify(townOf(f)))
  return useMemo(() => JSON.parse(key) as Town, [key])
}
