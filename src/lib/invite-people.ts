import type { PersonProfile } from '@/types/challenge';

// The invite flow passes the chosen people between screens as a route param, so the
// preview can show who's being invited without another request (max 20 people).
export type InvitePerson = Pick<PersonProfile, 'user_id' | 'first_name' | 'last_name' | 'avatar'>;

export function encodePeople(people: InvitePerson[]): string {
  return JSON.stringify(
    people.map(({ user_id, first_name, last_name, avatar }) => ({ user_id, first_name, last_name, avatar })),
  );
}

export function decodePeople(raw: string | undefined): InvitePerson[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
