/** Web has no Superwall: no paywalls, so nothing is ever shown. See superwall.tsx. */
import type { ReactNode } from 'react'

export const SuperwallRoot = ({ children }: { children: ReactNode }) => <>{children}</>

export const showPaywall = async (
  _placement: string,
  _options: { wanted: () => boolean; onShown?: () => void },
) => false
export const closePaywall = () => {}
