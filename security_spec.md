# Pera Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default Deny**: All unmatched Firestore paths are denied by default (`match /{document=**} { allow read, write: if false; }`).
2. **Verified Identity**: Write and private-read operations require an authenticated Firebase user with `request.auth.token.email_verified == true`.
3. **PII Isolation**: `/users/{userId}` stores email and profile preferences and can only be read (`get`), created, or updated by `request.auth.uid == userId`. `list` on `/users` is strictly forbidden.
4. **Master Gate**: `/users/{userId}/sessions/{sessionId}` requires the parent `/users/{userId}` document to exist (`exists(...)`), `request.auth.uid == userId`, and `ownerId == request.auth.uid`.
5. **Lock Integrity**: A session with `locked == true` cannot be deleted via Firestore rules until `locked` is toggled to `false`.
6. **Temporal Integrity & Immutability**: `createdAt` must equal `request.time` on creation and remain immutable on updates; `updatedAt` must equal `request.time` on both creation and update. `uid`, `id`, and `ownerId` are immutable.
7. **Bounded Payloads**: Every string field enforces `.size()`, arrays (`interests`, `messages`) enforce strict maximum item counts, and IDs match `^[a-zA-Z0-9_\-]+$`.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Unauthenticated read** on `/users/userA` -> `PERMISSION_DENIED`.
2. **Cross-user PII read** (`userB` reads `/users/userA`) -> `PERMISSION_DENIED`.
3. **Directory scraping** (`userA` lists `/users`) -> `PERMISSION_DENIED`.
4. **Unverified email spoof** (`email_verified: false` writes `/users/userA`) -> `PERMISSION_DENIED`.
5. **Shadow field injection** on `/users/userA` (`{ ..., isAdmin: true }`) -> `PERMISSION_DENIED`.
6. **Orphan session create** (`/users/userA/sessions/s1` without `/users/userA` doc existing) -> `PERMISSION_DENIED`.
7. **Owner spoofing** on session create (`/users/userA/sessions/s1` with `ownerId: "userB"`) -> `PERMISSION_DENIED`.
8. **ID poisoning** on `/users/userA/sessions/bad$id..` or 300-char ID -> `PERMISSION_DENIED`.
9. **Client timestamp forgery** (`createdAt` or `updatedAt` set to past time instead of `request.time`) -> `PERMISSION_DENIED`.
10. **Immutable field mutation** (`ownerId` or `createdAt` changed on session update) -> `PERMISSION_DENIED`.
11. **Unbounded array/string DoW** (`interests` with 50 items or 10KB `title`) -> `PERMISSION_DENIED`.
12. **Locked session deletion** (`delete` `/users/userA/sessions/s1` when `locked == true`) -> `PERMISSION_DENIED`.
