import 'expo-sqlite/localStorage/install';
import { AuthRetryableFetchError, createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';
import { deleteItemAsync, getItemAsync, setItemAsync } from 'expo-secure-store'
import { isPreview } from './clock';
import { fetchInTime, GIVE_UP_MS, NO_ANSWER } from './time-limit';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
/** What this build was made without. The client below throws without them, before anything is drawn: the root layout says it instead. */
export const missingSettings = [
  !(url && URL.canParse(url)) && 'EXPO_PUBLIC_SUPABASE_URL',
  !key && 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
].filter((name) => name !== false);
const supabaseUrl = missingSettings.length ? 'https://missing.invalid' : url!;
const supabasePublishableKey = key || 'missing';

/** The library's own default, named here so the saved session can be read without it (`storedUserId`). */
const storageKey = `sb-${new URL(supabaseUrl).hostname.split('.')[0]}-auth-token`;

/**
 * While a session is saved but cannot be refreshed (offline, the auth server is down), the library asks for data as nobody:
 * the server would answer "nothing", and that would pass for the truth. Such a request fails instead.
 * Every request has a time limit, writes too: each write is safe to send again (one row per key, or an id made on the phone).
 */
const fetchAsPlayer: typeof fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  const anonymous = new Headers(init?.headers).get('Authorization') === `Bearer ${supabasePublishableKey}`;
  if (anonymous && !url.includes('/auth/v1/') && storedUserId()) throw new Error(NO_ANSWER);
  if (isPreview() && !url.includes('/auth/v1/') && !/^(GET|HEAD)$/i.test(init?.method ?? 'GET')) throw new Error(NO_ANSWER);
  return fetchInTime(input, init, GIVE_UP_MS);
};

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  global: { fetch: fetchAsPlayer },
  db: { retry: false }, // React Query and the outboxes try again; the library's own tries under them made it 24 s
  auth: {
    storageKey,
    storage: localStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// A session that has to be refreshed first waits for the server as well, and the library keeps trying for half a minute.
const getSession = supabase.auth.getSession.bind(supabase.auth);
supabase.auth.getSession = () => {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<Awaited<ReturnType<typeof getSession>>>((done) => {
    timer = setTimeout(
      () => done({ data: { session: null }, error: new AuthRetryableFetchError(NO_ANSWER, 0) }),
      GIVE_UP_MS,
    );
  });
  return Promise.race([getSession(), late]).finally(() => clearTimeout(timer));
};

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
    global: { fetch: (input, init) => fetchInTime(input, init) },
    db: { retry: false },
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
