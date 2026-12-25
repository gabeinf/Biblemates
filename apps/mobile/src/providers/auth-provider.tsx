import { AuthContext } from '../hooks/use-auth-context'
import { storedUserId, supabase } from '../lib/supabase'
import { PropsWithChildren, useCallback, useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { onlineManager } from '@tanstack/react-query'
import type { Profile } from '../types/db'

/** No answer (offline, a timeout, a server that is down) says nothing about the session; only a refusal ends it. */
const noAnswer = (e: { status?: number }) => !e.status || e.status >= 500 || e.status === 429

export default function AuthProvider({ children }: PropsWithChildren) {
  // The saved session says who this is before the server has confirmed it, so a cold start waits for no network.
  const [claims, setClaims] = useState<Record<string, any> | undefined | null>(() => {
    const sub = storedUserId()
    return sub ? { sub } : undefined
  })
  const [profile, setProfile] = useState<Profile | null>()

  // Fetch the claims once, and subscribe to auth state changes
  useEffect(() => {
    const fetchClaims = async () => {
      const { data, error } = await supabase.auth.getClaims()
      if (error && noAnswer(error)) return setClaims((known) => known ?? null)
      if (error) console.error('Error fetching claims:', error)
      setClaims(data?.claims ?? null)
    }

    fetchClaims()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(fetchClaims)

    return () => {
      subscription.unsubscribe()
    }
  }, [])

  const userId: string | null = claims?.sub ?? null

  const refreshProfile = useCallback(async () => {
    if (!userId) {
      setProfile(null)
      return
    }
    const { data, error } = await supabase
      .from('profiles')
      .select('id, display_name, avatar_url')
      .eq('id', userId)
      .maybeSingle()
    if (!error) setProfile(data)
  }, [userId])

  // Fetch the profile when the claims change
  useEffect(() => {
    if (claims === undefined) return
    void refreshProfile()
  }, [claims, refreshProfile])

  // A profile that could not be read is asked for again when the app, or the connection, comes back.
  const missing = !!userId && !profile
  useEffect(() => {
    if (!missing) return
    const app = AppState.addEventListener('change', (s) => s === 'active' && void refreshProfile())
    const net = onlineManager.subscribe((online) => online && void refreshProfile())
    return () => {
      app.remove()
      net()
    }
  }, [missing, refreshProfile])

  return (
    <AuthContext.Provider
      value={{
        claims,
        isLoading: claims === undefined,
        profile,
        userId,
        isLoggedIn: claims != undefined,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
