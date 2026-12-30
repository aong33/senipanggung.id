# Supabase integration status and acceptance

## Current implementation
- Project `senipanggung-id` (`juxopfroackgmvbvhcor`) is active in Singapore.
- Database was confirmed empty before implementation.
- Next.js SSR browser/server clients and session-refresh middleware have been added to the development branch.
- Email magic-link login and email/password signup UI are available on the development branch.
- Signup permits only Organizer or Talent; a database trigger in the review-only SQL draft maps metadata to a constrained profile role and never grants Admin.
- Pinned dependencies: `@supabase/ssr` 0.10.0 and `@supabase/supabase-js` 2.100.1.
- `database/booking-history-foundation.sql` is a review-only schema draft with constrained signup roles, participant-scoped booking reads, private evidence storage, and immutable event/document metadata triggers. It has NOT been applied.
- No storage bucket or RLS policies have been created in the live project yet.
- Existing booking UI is not yet migrated to shared database records.

## Required Vercel environment variables
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

Never expose a service-role or secret key through a `NEXT_PUBLIC_` variable.

## Security review blockers before migration
1. Role assignment is created by a database trigger from a constrained signup value (Organizer/Talent only); Admin must be provisioned separately by trusted operators. Users cannot update their own role.
2. Booking event and document metadata inserts are intentionally not granted to client sessions; add trusted server-side transition/upload-finalization functions that validate each operation and append immutable records.
3. Storage paths are scoped to UUID booking ID and uploader ID. Storage read policies validate UUID path format before casting. Document metadata has a MIME allowlist and 50 MB size ceiling; only trusted server-side upload finalization may insert metadata. Downloads must use private bucket access or short-lived signed URLs.
4. Test RLS with Organizer, Talent, and unrelated user identities.
5. Immutable triggers now reject UPDATE/DELETE on booking event and document metadata rows in the SQL draft. Verify public Talent profile visibility does not expose private fields and test the trigger behavior before migration.

## Acceptance tests
- Organizer creates booking; Talent can read the same record.
- Unrelated user cannot read booking, events, metadata, or Storage objects.
- Organizer uploads initial payment evidence; Talent can open original file.
- Talent uploads event proof; Organizer can open original file.
- Signed contract and all evidence remain available after logout/login and in a second browser.
- Verify all history entries persist and are ordered by server timestamp.
