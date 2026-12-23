# EmberList Firestore Security Specification

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: `/users/{userId}` contains user email and preferences and may only be read or written by the authenticated user where `request.auth.uid == userId`.
2. **Verified Writes**: All write operations require `request.auth.token.email_verified == true`.
3. **Parent Board Integrity**: A `TodoItem` at `/users/{userId}/boards/{boardId}/items/{itemId}` cannot be created unless the parent board document `/users/{userId}/boards/{boardId}` exists and `incoming().boardId == boardId` and `incoming().ownerId == userId`.
4. **Immutable Ownership & Timestamps**: `uid`, `ownerId`, `boardId`, and `createdAt` can never change after creation; `createdAt` and `updatedAt` must strictly equal `request.time`.
5. **Bounded Payloads**: All IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), task text is `1..280` chars, board title is `1..80` chars, column titles are `1..40` chars, and unknown shadow keys are rejected.

## 2. The "Dirty Dozen" Malicious Payloads (Must Return PERMISSION_DENIED)
1. **Shadow Field Injection on User Create**: `{ uid, displayName, email, doublePressEnabled: true, doublePressWindowMs: 450, triggerKey: "Space", activeBoardId: "main", createdAt: serverTimestamp(), updatedAt: serverTimestamp(), isAdmin: true }`
2. **Cross-User Profile Read (PII Leak)**: User B calling `get(/users/userA)`
3. **Unverified Email Write**: Authenticated user with `email_verified: false` creating a board
4. **Owner Spoofing on Board Create**: User A writing `/users/userA/boards/b1` with `ownerId: "userB"`
5. **Orphaned Todo Item**: Creating `/users/userA/boards/nonexistent/items/i1` when parent board does not exist
6. **Board ID Mismatch**: Creating `/users/userA/boards/b1/items/i1` with `boardId: "b2"`
7. **ID Poisoning (Oversized / Invalid Chars)**: Document ID `"a".repeat(200)` or `"bad/id$!"`
8. **Client-Forged Timestamp**: Setting `createdAt` or `updatedAt` to a client timestamp instead of `request.time`
9. **Immutable Field Tampering**: Updating a `TodoItem` to change `ownerId`, `boardId`, or `createdAt`
10. **Oversized Task Text (Denial of Wallet)**: Setting `text` to a 500-character string (`> 280`)
11. **Invalid Column Value**: Updating `TodoItem.column` to `"middle"` instead of `"left"` or `"right"`
12. **Unscoped Collection List Scraping**: User B calling `list(/users/userA/boards)` or querying items where `ownerId != request.auth.uid`
