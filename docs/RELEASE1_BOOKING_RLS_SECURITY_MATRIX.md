# Release 1 Booking Authorization & RLS Policy Matrix

**Status:** Review specification only. This is not an executable migration. No Supabase project or database has been changed.

## Identity model

- `auth.uid()` is the only source of the authenticated user ID.
- A booking participant is identified by a row in `bookings` where the authenticated ID matches `organizer_user_id` or `talent_user_id`.
- Never authorize using client-supplied role, user ID, `user_metadata`, profile display name, or a request-body actor ID.
- Administrative access must use a server-controlled authorization source, not a client-editable profile field or user metadata.
- RLS is required on every table in the exposed `public` schema. Private internal tables should also use least-privilege grants and RLS as defense in depth.

## Table policy matrix

| Resource | Organizer | Assigned Talent | Other authenticated user | Admin |
|---|---|---|---|---|
| Booking | Read own; create inquiry; update permitted event details only | Read assigned; respond availability; update permitted talent-side fields | No access | Audited operational read only |
| Booking events | Read own booking history | Read assigned booking history | No access | Audited read; append admin action only |
| Quotation/version | Read; accept final version; no edit after sent | Read; create quotation; decide counter-offer | No access | Audited read |
| Negotiation | Submit one counter-offer; read decision | Decide once; read offer | No access | Audited read; no decision substitution |
| Agreement | Read; sign as Organizer | Read; sign as Talent | No access | Audited read; cannot sign |
| Payment milestone | Read; propose schedule before agreement; no unilateral amendment | Read; agree to schedule | No access | Audited read |
| Transfer/evidence | Create transfer and upload evidence | Read evidence; confirm/reject receipt | No access | Audited read only |
| Receipt | Read | Confirm/reject own receipt attestation | No access | Read only; cannot confirm |
| Event completion/evidence | Read | Submit completion and proof | No access | Audited read only |
| Notification | Read own recipient records | Read own recipient records | No access | Operational metadata only |

## Required policy design

1. Booking SELECT policy: `TO authenticated USING ((select auth.uid()) = organizer_user_id OR (select auth.uid()) = talent_user_id)`.
2. Booking INSERT policy: Organizer identity must equal `(select auth.uid())`; Talent assignment must come from an authorized server-side talent selection flow, not arbitrary client input.
3. Booking UPDATE policy: split organizer-editable and talent-editable fields into narrow server commands or separate tables. If direct UPDATE is enabled, include both USING and WITH CHECK and prevent participant ID changes.
4. Child-table SELECT policies: use an `EXISTS` membership check against the parent booking, matching `auth.uid()` to either participant. Do not rely on `TO authenticated` alone.
5. Child-table INSERT policies: constrain both parent booking membership and actor role for that operation. For high-risk state transitions, prefer server-side command handlers with authenticated user validation and atomic database transactions.
6. Append-only records: deny UPDATE and DELETE to Organizer, Talent and ordinary Admin roles. Corrections are compensating events, never rewriting history.
7. Agreement signatures and payment receipts: client cannot set signer/receiver identity, timestamp, verification result or final status. Server derives actor from the authenticated session.
8. Storage: private buckets only. Object access requires booking membership verified through metadata/parent relationship. Signed URLs are short-lived and generated only after authorization. Never accept arbitrary object paths from the browser.
9. Views: any view exposed to authenticated clients must use Postgres 15+ `security_invoker = true`, or be kept in a non-exposed schema with access revoked from client roles.
10. No SECURITY DEFINER function should be introduced to bypass RLS. Any exceptional privileged function requires separate security review, fixed search_path, explicit auth.uid() checks and restricted EXECUTE grants.

## Atomic workflow invariants

- One counter-offer per quotation: database uniqueness/transaction guard, not just a disabled button.
- Counter-offer cannot be submitted after Talent's final decision or quotation acceptance.
- Talent decision can be recorded only once and only by the assigned Talent.
- Organizer acceptance must reference the exact final quotation version.
- Agreement signatures must refer to the same immutable agreement version and distinct participant identities.
- Organizer transfer evidence never changes a milestone to received.
- Only assigned Talent can append a receipt confirmation; the receipt record is immutable.
- Event completion requires assigned Talent and at least one accepted event-evidence object.
- Final completion requires final payment evidence and Talent receipt confirmation.
- Every mutation uses an idempotency key and expected aggregate version; stale versions return conflict, not silent overwrite.

## Security test matrix before any rollout

| Test | Expected result |
|---|---|
| Organizer A reads booking owned by Organizer B | Denied / no rows |
| Talent A reads booking assigned to Talent B | Denied / no rows |
| Unrelated user reads payment evidence metadata | Denied |
| Organizer changes `talent_user_id` or `organizer_user_id` | Denied |
| Client submits another user's actor ID | Ignored; actor derived from Auth |
| Organizer confirms own transfer as received | Denied |
| Talent confirms receipt for another booking | Denied |
| Talent attempts a second negotiation decision | Denied |
| Organizer attempts a second counter-offer via direct API | Denied |
| User guesses another booking's storage object key | Download denied |
| Replayed idempotency key | Same result; no duplicate event or transfer |
| Stale expected aggregate version | Conflict response; no mutation |
| Admin attempts to sign or confirm payment for a party | Denied |

## Implementation gate

Before schema implementation: approve table ownership, retention/deletion, video limits, admin permissions, legal basis, and the final user journey. Then confirm an existing Supabase project and environment. Any database migration, storage bucket creation, provider activation, or production rollout remains subject to explicit user authorization.
