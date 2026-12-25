import 'expo-sqlite/localStorage/install';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';
import { deleteItemAsync, getItemAsync, setItemAsync } from 'expo-secure-store'

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

/** The library's own default, named here so the saved session can be read without it (`storedUserId`). */
const storageKey = `sb-${new URL(supabaseUrl).hostname.split('.')[0]}-auth-token`;

/**
 * While a session is saved but cannot be refreshed (offline, the auth server is down), the library asks for data as nobody:
 * the server would answer "nothing", and that would pass for the truth. Such a request fails instead, and is retried.
 */
const fetchAsPlayer: typeof fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  const anonymous = new Headers(init?.headers).get('Authorization') === `Bearer ${supabasePublishableKey}`;
  if (anonymous && !url.includes('/auth/v1/') && storedUserId()) throw new TypeError('Network request failed');
  return fetch(input, init);
};

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  global: { fetch: fetchAsPlayer },
  auth: {
    storageKey,
    storage: localStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

/** Whose session is saved on this device, known at once and without a connection; null when signed out. */
export function storedUserId(): string | null {
  try {
    const session = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as { user?: { id?: string } } | null;
    return session?.user?.id ?? null;
  } catch {
    return null;
  }
}

/** A client that never stores a session, for work that must finish before the app sees the user as signed in. */
export const createScratchClient = () =>
  createClient(supabaseUrl, supabasePublishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

AppState.addEventListener('change', state => {
  if (state === 'active') {
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
});


const ExpoSecureStoreAdapter = {
  getItem: (key: string) => {
    console.debug('getItem', { key, getItemAsync })
    return getItemAsync(key)
  },
  setItem: (key: string, value: string) => {
    if (value.length > 2048) {
      console.warn(
        'Value being stored in SecureStore is larger than 2048 bytes and it may not be stored successfully. In a future SDK version, this call may throw an error.'
      )
    }
    return setItemAsync(key, value)
  },
  removeItem: (key: string) => {
    return deleteItemAsync(key)
  },
}
