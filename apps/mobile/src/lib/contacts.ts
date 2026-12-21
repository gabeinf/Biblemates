/**
 * Step 10: friends from the phone's contacts. Names and the first phone number are read into memory only: they are
 * never uploaded, stored or logged. The OS permission is asked only when the player taps "Allow contacts".
 */
import * as Contacts from 'expo-contacts'
import type { OnboardingFriend } from '@biblemates/shared'

export const MAX_FRIENDS = 10

export type ContactsResult =
  | { status: 'granted'; friends: OnboardingFriend[] }
  | { status: 'denied' }
  | { status: 'unavailable' }

type RawContact = {
  id?: string | null
  name?: string | null
  phoneNumbers?: { number?: string | null }[] | null
}

/** Contacts with a name, A to Z, each with its first phone number (if any). */
export function toFriends(raw: readonly RawContact[]): OnboardingFriend[] {
  return raw
    .filter((c) => c.id && c.name?.trim())
    .map((c) => ({
      id: c.id!,
      name: c.name!.trim(),
      phone: c.phoneNumbers?.[0]?.number?.trim() || undefined,
    }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

/** Picks or drops `friend`; a pick past MAX_FRIENDS changes nothing. */
export function toggleFriend(
  list: readonly OnboardingFriend[],
  friend: OnboardingFriend,
): OnboardingFriend[] {
  if (list.some((f) => f.id === friend.id)) return list.filter((f) => f.id !== friend.id)
  return list.length >= MAX_FRIENDS ? [...list] : [...list, friend]
}

/** Asks the OS for permission (the first time only), then reads the contacts. Never throws. */
export async function loadContacts(): Promise<ContactsResult> {
  try {
    if (!(await Contacts.isAvailableAsync())) return { status: 'unavailable' }
    const { status } = await Contacts.requestPermissionsAsync()
    if (status !== Contacts.PermissionStatus.GRANTED) return { status: 'denied' }
    const { data } = await Contacts.getContactsAsync({
      fields: [Contacts.Fields.Name, Contacts.Fields.PhoneNumbers],
    })
    return { status: 'granted', friends: toFriends(data) }
  } catch {
    return { status: 'unavailable' }
  }
}
