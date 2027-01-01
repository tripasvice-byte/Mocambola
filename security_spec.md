# FIFA Connect Moçambique — Security Specification (Phase 0)

## 1. Data Invariants
1. Only authenticated users with verified emails (`email_verified == true`) registered in `/admins/{uid}` or matching the bootstrapped administrator email may read or write any `fifa_connect_*` collection (strict PII protection for birth dates, national IDs, and FIFA IDs).
2. No FIFA Connect client secrets, client IDs, subscription keys, or webhook secrets may ever be stored in Firestore or client bundles; secrets stay strictly in server-side `process.env`.
3. Every Firestore document enforces strict allowlisted keys (`hasAll` + `hasOnly`), bounded string sizes, bounded array lengths, valid document IDs (`^[a-zA-Z0-9_\-]+$`), immutable `createdAt` / `ownerUid`, and server-enforced `request.time` timestamps.

## 2. Adversarial Payloads ("Dirty Dozen")
1. Unauthenticated read on `/fifa_connect_players/pl_1` -> `PERMISSION_DENIED`.
2. Non-admin authenticated user listing `/fifa_connect_players` -> `PERMISSION_DENIED`.
3. Admin impersonation with `email_verified: false` -> `PERMISSION_DENIED`.
4. Self-privilege escalation creating `/admins/{uid}` as a non-bootstrapped user -> `PERMISSION_DENIED`.
5. Shadow field injection (`isVerified: true` or `extraSecret: "x"`) on `fifa_connect_players` create -> `PERMISSION_DENIED`.
6. Owner UID spoofing (`ownerUid: "other_uid"`) on create -> `PERMISSION_DENIED`.
7. Mutating immutable `ownerUid` or `createdAt` on update -> `PERMISSION_DENIED`.
8. Client-forged timestamp (`createdAt` != `request.time`) -> `PERMISSION_DENIED`.
9. Oversized `fullName` (> 140 chars) or oversized document ID (> 128 chars) -> `PERMISSION_DENIED`.
10. Unbounded `sportsHistory` array (> 30 entries) or non-string element -> `PERMISSION_DENIED`.
11. Invalid `position` enum (`"STRIKER"`) or invalid `registrationSource` -> `PERMISSION_DENIED`.
12. Querying `fifa_connect_sync_logs` without admin role -> `PERMISSION_DENIED`.
