import { Linking, Platform } from 'react-native';

// Contacts and haptics came with a later build of the app. They are loaded when first
// needed, so a build without them keeps working and simply goes without.
type Haptics = typeof import('expo-haptics');
type Contacts = typeof import('expo-contacts');

let haptics: Promise<Haptics | null> | undefined;

function loadHaptics() {
  haptics ??= import('expo-haptics').catch(() => null);
  return haptics;
}

/** A light tap under the finger, for a counter. */
export function tapFeedback() {
  if (Platform.OS === 'web') return;
  void loadHaptics()
    .then((h) => h?.impactAsync(h.ImpactFeedbackStyle.Light))
    .catch(() => {});
}

/** A stronger signal when a count is complete. */
export function doneFeedback() {
  if (Platform.OS === 'web') return;
  void loadHaptics()
    .then((h) => h?.notificationAsync(h.NotificationFeedbackType.Success))
    .catch(() => {});
}

/** A signal that something was not right, without looking at the screen. */
export function warnFeedback() {
  if (Platform.OS === 'web') return;
  void loadHaptics()
    .then((h) => h?.notificationAsync(h.NotificationFeedbackType.Warning))
    .catch(() => {});
}

export type PickedPhone = { number: string; label: string | null };
export type PickedContact = { name: string; phones: PickedPhone[] };

export type PickResult =
  | { status: 'picked'; contact: PickedContact }
  | { status: 'cancelled' | 'unavailable' | 'denied' | 'limited' };

/**
 * Opens the phone's own contact picker. Access is settled first: a phone that refuses
 * it would let the user pick and then hand over nothing.
 */
export async function pickContact(): Promise<PickResult> {
  let contacts: Contacts;
  try {
    contacts = await import('expo-contacts');
  } catch {
    return { status: 'unavailable' };
  }
  try {
    let permission = await contacts.getPermissionsAsync();
    if (!permission.granted && permission.canAskAgain) {
      permission = await contacts.requestPermissionsAsync();
    }
    if (!permission.granted) return { status: 'denied' };

    const picked = await contacts.Contact.presentPicker();
    if (!picked) return { status: 'cancelled' };

    const { ContactField } = contacts;
    const fields = [ContactField.FULL_NAME, ContactField.COMPANY, ContactField.PHONES] as const;
    let details;
    try {
      details = await picked.getDetails(fields);
    } catch {
      // With access to chosen contacts only, anyone outside that choice cannot be read.
      return { status: permission.accessPrivileges === 'limited' ? 'limited' : 'unavailable' };
    }

    return { status: 'picked', contact: asPicked(details) };
  } catch {
    return { status: 'unavailable' };
  }
}

type RawContact = {
  fullName?: string | null;
  company?: string | null;
  phones?: { number?: string | null; label?: string | null }[] | null;
};

function asPicked(details: RawContact): PickedContact {
  const name = (details.fullName ?? '').trim() || (details.company ?? '').trim();
  const seen = new Set<string>();
  const phones: PickedPhone[] = [];
  for (const phone of details.phones ?? []) {
    const number = (phone.number ?? '').trim();
    // A fax line cannot be called.
    if (!number || seen.has(number) || /fax/i.test(phone.label ?? '')) continue;
    seen.add(number);
    phones.push({ number, label: (phone.label ?? '').trim() || null });
  }
  return { name, phones };
}

export type ContactListResult =
  | { status: 'loaded'; contacts: PickedContact[] }
  | { status: 'unavailable' | 'denied' };

/** Everyone in the phone's contacts who has a name, for choosing several at once. */
export async function loadPhoneContacts(): Promise<ContactListResult> {
  let contacts: Contacts;
  try {
    contacts = await import('expo-contacts');
  } catch {
    return { status: 'unavailable' };
  }
  try {
    let permission = await contacts.getPermissionsAsync();
    if (!permission.granted && permission.canAskAgain) {
      permission = await contacts.requestPermissionsAsync();
    }
    if (!permission.granted) return { status: 'denied' };

    const { ContactField } = contacts;
    const fields = [ContactField.FULL_NAME, ContactField.COMPANY, ContactField.PHONES] as const;
    const all = await contacts.Contact.getAllDetails(fields);
    const people = all.map(asPicked).filter((c) => c.name);
    people.sort((a, b) => a.name.localeCompare(b.name));
    return { status: 'loaded', contacts: people };
  } catch {
    return { status: 'unavailable' };
  }
}

/**
 * Whether WhatsApp is on the phone: false when it is not, true when it is or when the
 * build cannot tell (an older build is not allowed to ask).
 */
export async function mayHaveWhatsApp(): Promise<boolean> {
  try {
    return await Linking.canOpenURL('whatsapp://send');
  } catch {
    return true;
  }
}
