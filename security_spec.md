# AccountArk Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Strict Single-Owner Isolation**: Every `users/{userId}` document and every document inside `vaultItems`, `backupRuns`, and `securityLogs` can only be read, created, updated, or deleted by the authenticated AccountArk user whose `request.auth.uid == userId`.
2. **No Cross-User Queries or Directory Listing**: Listing `/users` is forbidden. Listing subcollections enforces `resource.data.ownerId == request.auth.uid`.
3. **No Plaintext Recovery Codes or Secrets**: `recoveryCodeHash` is bounded (`<= 256` chars) and stores only a salted `scrypt` hash. `ciphertext` stores AES-256-GCM encrypted records.
4. **Immutable Audit History**: `backupRuns` and `securityLogs` cannot be updated after creation; `createdAt` and `ownerId`/`uid` are immutable across all collections.
5. **Strict Server Timestamps & Bounded Payloads**: `createdAt` and `updatedAt` must equal `request.time`. All IDs match `^[a-zA-Z0-9_\-]+$` and are bounded `<= 128` chars.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Cross-Tenant User Read**: User B attempts `get(/users/userA)` -> `PERMISSION_DENIED`.
2. **User Directory Enumeration**: User A attempts `list(/users)` -> `PERMISSION_DENIED`.
3. **Cross-Tenant VaultItem Create**: User B attempts `create(/users/userA/vaultItems/item1)` with `ownerId: "userA"` -> `PERMISSION_DENIED`.
4. **Identity Spoofing in VaultItem**: User A attempts `create(/users/userA/vaultItems/item1)` with `ownerId: "userB"` -> `PERMISSION_DENIED`.
5. **Ghost Field Injection (Shadow Update)**: User A sends `{ ..., isAdmin: true }` on `users/userA` -> `PERMISSION_DENIED`.
6. **Immutable Timestamp Backdating**: User A creates `vaultItems/item1` with client `createdAt` != `request.time` -> `PERMISSION_DENIED`.
7. **Owner UID Mutation on Update**: User A updates `users/userA` attempting to change `uid` to `"userB"` -> `PERMISSION_DENIED`.
8. **ID Poisoning**: User A attempts `create(/users/userA/vaultItems/../../other)` or a 500-char ID -> `PERMISSION_DENIED`.
9. **Oversized Ciphertext Exhaustion**: User A sends `ciphertext` > 65536 chars -> `PERMISSION_DENIED`.
10. **Invalid Enum Injection**: User A creates `users/userA` with `retentionPeriod: "forever_hack"` -> `PERMISSION_DENIED`.
11. **Audit Log Tampering**: User A attempts `update(/users/userA/securityLogs/log1)` -> `PERMISSION_DENIED`.
12. **Orphan Subcollection Write**: User A attempts `create(/users/userA/vaultItems/item1)` before `users/userA` exists -> `PERMISSION_DENIED`.
