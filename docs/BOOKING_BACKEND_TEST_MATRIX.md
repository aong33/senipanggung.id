# Booking Backend Test Matrix — 31 December 2026

Status: test specification only. No database migration or live data mutation has been performed.

## A. Quotation and negotiation

| ID | Actor | Action | Expected result |
|---|---|---|---|
| Q-01 | Assigned Talent | Issue first quotation | New immutable quotation version; booking becomes quotation_sent; event appended |
| Q-02 | Organizer | Submit counter-offer after quotation | Exactly one counter-offer stored; booking becomes negotiating |
| Q-03 | Organizer | Submit second counter-offer | Rejected by unique booking constraint |
| Q-04 | Assigned Talent | Accept counter-offer | Decision recorded; accepted amount becomes next quotation version; booking returns to quotation_sent |
| Q-05 | Assigned Talent | Retain original quotation | Decision recorded; original quotation remains latest; booking returns to quotation_sent |
| Q-06 | Organizer | Accept final quotation | Booking becomes agreement_pending; event appended |
| Q-07 | Unrelated account | Read quotation/counter-offer | No rows returned by RLS |
| Q-08 | Organizer | Issue quotation or decide counter-offer | Rejected |
| Q-09 | Unassigned Talent | Issue quotation or decide counter-offer | Rejected |
| Q-10 | Anonymous | Execute quotation RPC | Rejected |
| Q-11 | Any participant | Re-submit a completed Talent decision | Rejected; decision and history remain unchanged |
| Q-12 | Any participant | Race two counter-offer submissions | At most one row accepted; booking row lock and unique constraint prevent duplicates |

## B. Booking and profile authorization

| ID | Actor | Action | Expected result |
|---|---|---|---|
| A-01 | Organizer | Create booking for an approved Talent | Allowed only when organizer_id matches auth.uid and target profile role is Talent |
| A-02 | Talent | Create booking | Rejected |
| A-03 | User | Read own private profile | Allowed |
| A-04 | User | Read another user's private profile row | Denied by profiles_read_own |
| A-05 | Anonymous / authenticated | Read public Talent directory | Only id and display_name exposed by public_talent_profiles |
| A-06 | User | Change own role through auth metadata/profile update | Must be rejected; no client role-update policy may exist |
| A-07 | New signup | Supply role=talent in user metadata | Profile remains Organizer until trusted onboarding/admin verification assigns Talent |

## C. Historical events and private documents

| ID | Actor | Action | Expected result |
|---|---|---|---|
| H-01 | Organizer/Talent participant | Read booking events and documents | Allowed for that booking only |
| H-02 | Unrelated account / anonymous | Read booking events/documents | Denied |
| H-03 | Participant | Update/delete historical event or document metadata | Rejected; append-only trigger and no mutation policy |
| H-04 | Organizer | Upload initial/final payment evidence | Allowed only for own booking |
| H-05 | Talent | Upload event proof | Allowed only for assigned booking |
| H-06 | Participant | Upload signed contract | Allowed for either participant |
| H-07 | Unrelated account | Read private Storage object | Denied |
| H-08 | Participant | Request signed URL for booking attachment | URL issued only after participant-scoped history read; short expiry |
| H-09 | User | Upload unsupported MIME, oversized, or mismatched file | Rejected |
| H-10 | User | Finalize metadata for a missing object | Rejected; no historical document row created |
| H-11 | User | Finalize another user's object path | Rejected |
| H-12 | User | Attempt overwrite/delete of evidence object | Denied by Storage policy (no update/delete policy) |

## D. Migration execution gates

Before applying the migration to even a non-production project:
1. Run the complete SQL against a disposable Supabase/PostgreSQL instance with the same extensions and Storage schema.
2. Verify the migration is transactional and rerunnable only if explicitly designed to be so; current migration uses plain CREATE statements and is intended as one-time.
3. Inspect all effective grants and policies with catalog queries.
4. Test RLS under anon, Organizer, assigned Talent, unrelated authenticated user, and service-role contexts.
5. Verify Storage folder path format matches the upload API exactly: `booking_id/user_id/object_name`.
6. Verify the public Talent view exposes only its explicit projection and cannot be expanded to private columns.
7. Verify all SECURITY DEFINER functions use a fixed empty search_path, explicit actor checks, and narrowly granted EXECUTE privileges.
8. Confirm no role self-assignment route/policy exists; implement trusted Talent onboarding before enabling real Talent accounts.
9. Execute concurrent counter-offer tests to prove the one-offer invariant.
10. Only after all tests pass, request explicit approval to apply the migration to a designated non-production database.

## Current source-review findings

- The four quotation command functions validate authenticated actor and booking participant role in SQL, use booking-row locks, append booking events, and have explicit EXECUTE grants for authenticated users only.
- The one-counter-offer invariant is backed by a unique booking_id constraint.
- Historical event/document tables have no client UPDATE/DELETE policies and have mutation-rejection triggers.
- Storage is private; read/upload policies scope objects to booking participants and the booking/user folder path.
- Public Talent directory is a view projecting only id and display_name. Its view-owner/RLS behavior must be confirmed against the deployed PostgreSQL version.
- New signups default to Organizer. A trusted Talent verification/onboarding process is not yet implemented.
- The SQL has not been executed. Source inspection is not equivalent to SQL integration testing.
- Booking UI remains local-preview state and is not wired to the quotation APIs. No end-to-end cross-account behavior is claimed.

## Approval boundary

This document does not authorize migration execution, bucket creation, provider activation, paid services, production deployment, or PR merge.


## E. Evidence upload validation (PAY-DM-09)

| ID | Actor | Action | Expected result |
|---|---|---|---|
| U-01 | Organizer | Upload PDF/JPEG/PNG payment evidence at or below 10 MB | Allowed for own booking only |
| U-02 | Talent | Upload PDF/JPEG/PNG event proof at or below 10 MB | Allowed for assigned booking only |
| U-03 | Either participant | Upload signed agreement PDF at or below 10 MB | Allowed for own booking only |
| U-04 | Any user | Upload 10 MB + 1 byte | Rejected by API and Storage bucket |
| U-05 | Any user | Upload WebP/video or unsupported MIME | Rejected by API, Storage and metadata constraint |
| U-06 | Unrelated user | Request signed upload URL for another booking | Rejected |
| U-07 | Participant | Finalize metadata before object exists | Rejected |
| U-08 | Participant | Finalize object with mismatched MIME or size | Rejected |
| U-09 | Participant | Finalize same object twice | Second insert rejected by unique object_path |


## F. Canonical document finalization endpoint

| ID | Actor | Action | Expected result |
|---|---|---|---|
| D-10 | Authenticated participant | POST to `documents/complete` legacy route | HTTP 410; no metadata row inserted |
| D-11 | Authorized uploader | Upload object then POST to `documents/finalize` | One metadata row created |
| D-12 | Unauthorized user | Attempt to finalize another user's object path | HTTP 403; no metadata row |
| D-13 | Participant | Finalize same object path twice | Second attempt rejected by unique object path; no duplicate history item |
| D-14 | Participant | Finalize object with mismatched MIME or oversized object | Rejected; no metadata row |
| D-15 | Organizer/Talent | Open booking history | Both participant roles receive the same document metadata and valid short-lived signed links |
