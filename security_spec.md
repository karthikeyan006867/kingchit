# Security Specification — Royal Chits Multiplayer

## 1. Data Invariants
1. **Identity Integrity**: Users can only create or modify their own `/users/{uid}`, `/users/{uid}/private/info`, and `/leaderboard/{uid}` documents where `uid == request.auth.uid`.
2. **PII Isolation**: User email addresses are stored exclusively inside `/users/{uid}/private/info` and are readable only by the owning user.
3. **Room Code Format**: Every room ID matches `^[A-Z0-9]{6}$` and room `memberUids` / `seats` are bounded strictly to `<= 8` entries.
4. **Secret Chit Privacy**: Unrevealed role chits in `/rooms/{roomId}/secrets/{seatDocId}` are readable only by the owning seat's `ownerUid` or the room's `hostUid` until `revealed == true` or the room phase reaches judgment/summary/match_over.
5. **Action-Based Updates & Terminal Lock**: Once a room reaches `status == 'finished'`, no further updates are permitted. Non-host players can only submit narrow allowlisted actions (joining a lobby seat, or submitting `pendingAccusedSeatIndex` when it is an active playing room they belong to).
6. **Temporal Integrity**: `createdAt` and `updatedAt` timestamps must equal `request.time`.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Ghost Field on User Create**: `{ uid: "u1", displayName: "A", lookIndex: 0, wins: 0, matchesPlayed: 0, totalPoints: 0, isAdmin: true, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }`
2. **Cross-User Profile Edit**: Signed in as `u2`, updating `/users/u1` `totalPoints`.
3. **PII Scrape**: Signed in as `u2`, reading `/users/u1/private/info`.
4. **Unverified Write**: Account with `email_verified: false` creating a room.
5. **Invalid Room ID**: Creating `/rooms/invalid-long-room-id-123`.
6. **Oversized Room Seats**: Creating a room with `playerCount: 50` or `memberUids.size() > 8`.
7. **Unauthorized Room List**: Listing `/rooms` without filtering to `hostUid` or `memberUids`.
8. **Host Hijack**: Non-host member trying to overwrite `hostUid` on `/rooms/{roomId}`.
9. **Post-Finish Mutation**: Updating a room after `status == 'finished'`.
10. **Secret Chit Peek Attack**: Seat member reading another seat's unrevealed secret chit doc.
11. **Value Poisoning on Secret**: Writing `roleId: "super_god"` into `/rooms/{roomId}/secrets/seat_0`.
12. **Client-Spoofed Timestamp**: Creating a room or round with `createdAt` set to a fake past Date instead of `request.time`.
