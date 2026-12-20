# Security Specification — Starnibo Football TV

## Data Invariants
1. Passwords are never stored in plaintext or hardcoded; server authentication uses per-user random salts with `scrypt` hashing and timing-safe comparisons.
2. Ordinary users cannot self-assign `role: 'admin'` or `role: 'owner'`, nor modify their own role, suspension status, or subscription expiry.
3. Initial owner setup is restricted to the authorized owner account and locked once claimed.
4. Public match listings (`/matches` and `/api/bootstrap`) never expose protected streaming URLs.
5. Protected streaming URLs (`/streams/{streamId}` and `/api/streams/:matchId`) require an active, non-expired premium subscription or verified admin/owner role for premium matches.
6. Only `https://` and `http://` streaming URLs are accepted (`https://` required for official broadcaster embeds); unsafe schemes are rejected.
7. Mobile-money payment submissions (`Mixx by Yas`, `M-Pesa`, `Airtel Money`, `HaloPesa`) start strictly as `pending` and require manual administrator verification before activating premium access.
8. Admin privilege checks in Firestore rules strictly require `request.auth.token.email_verified == true`.
9. User PII (`email`, `phone`) is isolated under `/users/{userId}/private/{docId}` readable only by the owner or verified admin.
