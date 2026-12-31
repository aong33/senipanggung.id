# Booking Foundation Security Review — 30 December 2026

## Scope

Review of `database/booking-history-foundation.sql` and the authenticated booking-history/document routes. This is a source review only. The migration has not been executed against Supabase.

## Finding fixed

### Private profile row visibility was broader than necessary

The initial authenticated profile SELECT policy allowed every authenticated user to read every Talent profile row. The current `profiles` table presently contains only a small set of fields, but this is an unsafe default: future private columns could become visible to all authenticated users.

**Change:** replace the broad policy with `profiles_read_own`, which allows authenticated users to select only their own profile row. Talent discovery must use the narrowly projected `public_talent_profiles` view (`id`, `display_name`) instead.

Commit: `a29d2ca7bcb2c43565a1c5ae059e1457aed798f5`.

## Remaining review gates

1. Review the public Talent view's owner-privilege semantics and confirm that only its explicit projection is exposed through the Data API.
2. Confirm the Talent role assignment workflow is privileged and cannot be self-assigned through user metadata or direct profile updates.
3. Review all Storage policies against the actual upload object-path format; verify participants can read only their booking's objects and cannot overwrite or delete evidence.
4. Confirm server-only signed upload URL issuance and finalization verify the same booking participant, role, document type, MIME type, size, and object path.
5. Review all SECURITY DEFINER functions for fixed search paths, explicit actor checks, and least-privilege EXECUTE grants.
6. Add SQL integration tests for Organizer/Talent/other-user/anonymous access, counter-offer uniqueness, quotation role checks, history immutability, and document access.
7. Test signed URL expiry and ensure URLs are not stored in historical records or logs.
8. Confirm retention, backup, restore, and deletion obligations with legal and operational owners.

## Known implementation gap

The database project currently reports no application tables. The quotation command API routes exist, but UI actions still use local preview state and the SQL RPCs are not deployed. End-to-end behavior cannot be tested until the migration is reviewed and explicitly approved for a non-production database.

## Approval boundary

No migration, bucket creation, policy activation, paid service, production change, or PR merge was performed as part of this review.


## Additional migration-order defect fixed

A source-level dependency review found that the quotation RLS policies referenced `public.is_booking_participant(uuid)` before that helper was created later in the migration. PostgreSQL would reject the migration at policy creation.

**Change:** moved the helper definition to immediately before the first quotation RLS policy that uses it, after the bookings table exists, and removed the later duplicate definition. The helper remains `SECURITY INVOKER`, uses an empty search path, and is granted only to authenticated users for policy/storage evaluation.

Commit: `9e4b1ddfc4ca32466cebbdd124df1164169ec6ab`.

This is still a source review; no migration has been applied.


## Additional SQL syntax and duplicate-definition defects fixed

A subsequent full-file source scan found two malformed dollar-quote delimiters in the participant helper and Storage policy section. Those delimiters are now balanced across all ten SQL function bodies.

The same scan found a second duplicate definition of `public.is_booking_participant(uuid)`. The extra definition has been removed. The migration now contains one definition, before every policy that references it.

Commits:
- `e4bc6c4fa7813dad9996b2e956e54e27c97b9728` — repair malformed dollar-quote delimiters.
- `921b54e36b34d4b9ec32141bc4569f14e4d1a068` — remove duplicate helper definition.

These fixes improve source consistency but do not replace execution against a disposable PostgreSQL/Supabase database. The migration remains unapplied.


## Booking creation API aligned with private-profile RLS

The booking creation route previously looked up the target Talent through the private `profiles` table and selected both `id` and `role`. That conflicts with the deliberately restrictive `profiles_read_own` policy for an Organizer creating a booking for another account.

**Change:** the route now checks the target through `public_talent_profiles` and selects only `id`. The Organizer's own role is still checked against their own private profile row. This keeps booking creation aligned with the public directory projection and avoids widening private profile access.

Commit: `4359ab532f9bdfb55bf6cba8cbb30306744a45d1`.

This is a source-level correction. It still requires integration testing with an authenticated Organizer and a verified Talent account after the migration is explicitly approved and applied to a non-production database.


## Critical booking-insert RLS gap fixed

The API grants direct authenticated INSERT to `public.bookings`, but the migration had no INSERT policy. With RLS enabled, every Organizer booking inquiry would therefore be rejected even though the API route validated the user.

**Change:** added `bookings_insert_organizer` with checks that:
- `organizer_id` equals the authenticated user;
- the target exists in the narrow `public_talent_profiles` projection;
- the initial status is `quotation_requested`;
- currency is IDR.

The policy checks Talent eligibility through the public projection rather than querying `profiles` directly, because private profile RLS intentionally hides other users' rows.

Commits:
- `bdf6a8690bdb13382b2c9eee3a558345d17bfb83` — initial insert policy.
- `17d5620f4c7a3b663e39bef20ae8cc6ab0b889bc` — align eligibility lookup with public projection.

This fixes the missing-policy source defect. Actual authenticated INSERT and cross-account RLS tests remain required after migration approval.


## Duplicate and role-enforcement defects in booking INSERT policies fixed

The migration briefly contained both the new `bookings_insert_organizer` policy and an older `bookings_create_organizer` policy. PostgreSQL permits multiple permissive INSERT policies, which are OR-combined; retaining the old policy would have weakened the new checks and kept a direct lookup against another user's private profile.

**Changes:**
- Removed the legacy `bookings_create_organizer` policy. There is now one booking INSERT policy.
- Added an explicit check that the authenticated user's own profile role is `organizer`.
- Kept target Talent validation through `public_talent_profiles`.
- Retained the Organizer identity, initial status and IDR checks.

Commits:
- `56aa3f26afb974ac9790f354930f1de4fe334119` — remove legacy policy.
- `3145929c6e10a9d0f9cc80e2bc7e76b790476fa5` — enforce Organizer role.

This is source-level validation only; the migration is not applied.


## Participant helper definition order and EXECUTE grants corrected

A source-order audit found that `public.is_booking_participant(uuid)` was defined after the first booking event/document policies that referenced it. PostgreSQL resolves policy expressions when each policy is created, so this order could make the migration fail.

**Changes:**
- Moved the helper definition before every dependent booking-event, booking-document, quotation, counter-offer, and Storage policy.
- Revoked default execution from `PUBLIC` and `anon`.
- Granted execution only to `authenticated`.

Commits:
- `8fba1634c6d5f197400a24c709bf0511c7f93ade` — move helper before dependent policies.
- `7721ffc99428bf6efae4177dfdc267194fc33e0d` — restrict helper execution grants.

The helper is `SECURITY INVOKER`, so its booking lookup remains subject to the caller's RLS visibility. SQL execution and role-based integration tests are still outstanding.


## Booking evidence upload limits aligned with PAY-DM-09

The earlier booking upload API and Storage bucket allowed files up to 50 MB and included WebP/video MIME types. This did not match the approved payment-evidence rule (PDF/JPG/JPEG/PNG, maximum 10 MB per file).

**Changes:**
- Upload URL and both finalization endpoints now enforce a 10 MB maximum.
- API MIME allowlists are limited to PDF, JPEG and PNG.
- Database document metadata constraints and private Storage bucket configuration now use the same 10 MB limit and MIME allowlist.
- This applies to booking evidence and signed contract attachments; portfolio media remains a separate product feature and must not use this booking evidence bucket.

Commits:
- `93a968a9608a75ab02f8da9feee3f072834e9ac3`
- `9b04f8e6e8568bef488c9470407491f2e4d5a01f`
- `2f001b237f880ad17ab20ee3e1c460b8e50ee4af`
- `661ef540b3bc1e6d767f6090f432674c9be35036`
- `b042c1fc3758d92634283d4bef64de9a320b36d6`

The migration is still unapplied. Existing objects, bucket configuration and actual Supabase upload behavior have not been tested.


## Duplicate document finalization endpoint retired

Audit found two endpoints that independently inserted rows into `booking_documents`:
- `POST /api/bookings/:bookingId/documents/finalize`
- `POST /api/bookings/:bookingId/documents/complete`

They used different request shapes and different Storage metadata validation. This creates drift and increases the chance that one path bypasses a check added to the other.

**Change:** the legacy `documents/complete` route is now non-mutating and returns HTTP 410 with the canonical replacement. `documents/finalize` is the single supported metadata-registration endpoint; it checks participant/role ownership, object path, actual Storage metadata, MIME and size before inserting the document record.

Commit: `44a602f5a2e7fa2cb46b0c8fd3467de4eae10e1c`.

The current UI page and BookingPaymentTracking component do not call either document endpoint; BookingPaymentTracking remains local component state. Therefore this backend foundation is not yet end-to-end wired to the booking UI. A separate integration task is required before users can rely on uploads appearing in historical flow.
