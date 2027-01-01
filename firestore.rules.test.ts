/**
 * Phase 0 Rules Verification Spec for FIFA Connect Moçambique.
 * Validates Dirty Dozen invariants against DRAFT_firestore.rules / firestore.rules.
 */
export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Unauthenticated player read', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Non-admin list fifa_connect_players', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Unverified email admin spoof', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Self privilege escalation in /admins', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Shadow field injection (isVerified)', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Owner UID spoofing on create', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Mutation of immutable ownerUid/createdAt', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Client-forged createdAt timestamp', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Oversized string or invalid ID', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Unbounded sportsHistory array (>30)', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Invalid position or source enum', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Non-admin list sync logs or mutation of logs', expected: 'PERMISSION_DENIED' },
] as const;
