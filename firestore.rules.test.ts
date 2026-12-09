// Reference security rules test suite verifying the Dirty Dozen invariants against AccountArk's Firestore rules.
export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Cross-Tenant User Read', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'User Directory Enumeration', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Cross-Tenant VaultItem Create', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Identity Spoofing in VaultItem', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Ghost Field Injection', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Immutable Timestamp Backdating', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Owner UID Mutation on Update', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'ID Poisoning', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Oversized Ciphertext Exhaustion', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Invalid Enum Injection', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Audit Log Tampering', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Orphan Subcollection Write', expected: 'PERMISSION_DENIED' },
] as const;
