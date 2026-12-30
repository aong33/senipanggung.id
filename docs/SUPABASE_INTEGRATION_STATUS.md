# Supabase integration status and acceptance

## Current implementation
- Project `senipanggung-id` (`juxopfroackgmvbvhcor`) is active in Singapore.
- Database was confirmed empty before implementation.
- Next.js SSR browser/server clients and session-refresh middleware have been added to the development branch.
- Email magic-link login and email/password signup UI are available on the development branch.
- Signup permits only Organizer or Talent; a database trigger in the review-only SQL draft maps metadata to a constrained profile role and never grants Admin.
- Pinned dependencies: `@supabase/ssr` 0.10.0 and `@supabase/supabase-js` 2.100.1.
- `database/booking-history-foundation.sql` is a review-only schema draft with constrained signup roles, participant-scoped booking reads, private evidence storage, immutable event/document metadata triggers, and explicit least-privilege Data API grants. It has NOT been applied.
- No storage bucket or RLS policies have been created in the live project yet.
- Existing booking UI is not yet migrated to shared database records.

## Required Vercel environment variables
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

Never expose a service-role or secret key through a `NEXT_PUBLIC_` variable.

## Security review blockers before migration
1. Role assignment is created by a database trigger from a constrained signup value (Organizer/Talent only); Admin must be provisioned separately by trusted operators. Users cannot update their own role.
2. Booking event inserts remain unavailable to client sessions; document metadata INSERT is granted to authenticated users but constrained by participant/type/uploader RLS, and the upload finalization API verifies the stored object before inserting metadata. Review the policy and API together before migration.
3. Storage paths are scoped to UUID booking ID and uploader ID. Storage read policies validate UUID path format before casting. Document metadata has a MIME allowlist and 50 MB size ceiling; the authenticated finalization API inserts metadata only after checking the stored object and participant role. Downloads must use private bucket access or short-lived signed URLs.
4. Test RLS with Organizer, Talent, and unrelated user identities.
5. Immutable triggers reject UPDATE/DELETE on booking event and document metadata rows. Trigger functions are not client-callable; the participant helper is executable only by authenticated users. Verify public Talent profile visibility does not expose private fields and test trigger behavior before migration.
6. Explicit SELECT/INSERT grants for document metadata are paired with restrictive RLS. Confirm actual project default privileges and test anon/authenticated access before enabling the schema. The participant helper grant is placed after function creation, and initial booking history is recorded atomically by a trigger.

## Acceptance tests
- Organizer creates booking; Talent can read the same record.
- Unrelated user cannot read booking, events, metadata, or Storage objects.
- Organizer uploads initial payment evidence; Talent can open original file.
- Talent uploads event proof; Organizer can open original file.
- Signed contract and all evidence remain available after logout/login and in a second browser.
- Verify all history entries persist and are ordered by server timestamp.
