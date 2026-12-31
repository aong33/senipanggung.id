# Talent Onboarding and Role Security — 31 December 2026

## Decision

Public self-registration creates an Organizer account only. A registrant cannot assign their own Talent or Admin role through client-editable auth metadata.

The signup UI no longer offers a Talent role selector or sends a role field in signup metadata. It explains that Talent registration will be available through a verification workflow.

## Current controls

- The database auth-user trigger assigns `organizer` regardless of submitted role metadata.
- Public signup sends only `display_name` as user metadata.
- Admin is not selectable in public signup.
- Booking creation verifies the current user's private role and resolves the target through the narrow `public_talent_profiles` projection.

## Required future Talent verification workflow

A separate, authorized process is still required before real Talent onboarding can be enabled:

1. User submits a Talent application and profile evidence.
2. Application is stored separately from the authoritative `profiles.role` value.
3. Authorized Admin reviews identity/profile eligibility.
4. Approval invokes a server-only Supabase operation with a service-role credential held only on the server.
5. The operation verifies the actor's Admin authorization independently and updates the account role to Talent.
6. Every approval/rejection is recorded in an append-only audit log with actor, target, decision, reason, and timestamp.
7. The Talent becomes visible in `public_talent_profiles` only after approval.
8. Rejection and resubmission preserve prior decisions and evidence history.

## Security requirements

- Never accept `role`, `is_admin`, or equivalent privilege fields from public request bodies or user metadata.
- Never expose service-role keys to browser code or public environment variables.
- Do not let users update their own role through profile APIs or RLS policies.
- Admin access must come from a separately trusted provisioning path, not public signup.
- Add rate limits, file validation, malware scanning, privacy/retention rules, and reviewer authorization before accepting identity evidence.
- Keep Talent application evidence private and visible only to the applicant and authorized reviewers.
- Test Organizer, pending applicant, approved Talent, Admin, unrelated authenticated user, and anonymous access.

## Status

The public signup UI is aligned with the Organizer-only trigger policy. The actual Talent application, Admin review UI, privileged approval API, and audit table are not implemented. This document is a design/security baseline, not a claim that Talent onboarding is complete.

No migration was applied, no service-role secret was created, and no paid service was enabled.
