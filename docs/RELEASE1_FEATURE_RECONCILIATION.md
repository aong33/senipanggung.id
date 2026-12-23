# Release 1 Feature Reconciliation Register

**Date:** 22 December 2026  
**Working branch:** `feature/release1-feature-reconciliation`  
**Base:** `feature/booking-direct-payment-tracking-ui`  
**Purpose:** Recover agreed Release 1 capabilities that were present in earlier preview branches but are absent from the current integrated baseline. This register is not approval to reintroduce obsolete booking or payment rules.

## Baselines inspected

- `feature/booking-lifecycle-guards` — prior feature-rich UI and workflow baseline, including the Event Coordinator profile, discovery filters, Talent Studio, social feed, portfolio, Stories, public profile, booking change governance, activity timeline, and QA notes.
- `feature/event-coordinator-profile` — focused organization-profile additions.
- `test/playwright-booking-e2e` — earlier booking workflow browser tests.
- `feature/booking-direct-payment-tracking-ui` — current direct-payment UI/domain and governance work.
- `main` — current integrated baseline after PR #4.

The old booking branch diverged from main (117 commits ahead, 1 behind at comparison time). It must not be merged wholesale.

## Recovery inventory

| Capability | Earlier evidence | Current treatment | Reconciliation requirement |
|---|---|---|---|
| Event Coordinator organization profile | PR #2 and feature-rich branch | Not assumed present until verified screen-by-screen | Restore organization identity, organizer type, contact, legal name, website, location, service areas, event focus, description, event history and completeness |
| Talent Studio | PR #3 UX follow-up | Restore selectively | Keep portfolio management and public-profile selection |
| Portfolio media | PR #3 Talent Studio follow-up | Restore selectively | Up to 3 media per work; media preview, caption and genre; persistence remains a future backend task |
| Reel/permanent works | Product decisions and PR #3 | Restore selectively | Permanent works remain in portfolio/feed and can be selected for public profile |
| Stories | PR #3 Talent Studio follow-up | Restore selectively | Follower-only, 24-hour expiry, private Talent archive; not conflated with permanent portfolio |
| Social feed and Following | PR #3 UX follow-up | Restore selectively | Distinct feed tabs and follow/unfollow state; Story visibility follows current follows |
| Public Talent profile | PR #3 Talent Studio follow-up | Implemented in preview branch | Shared read-only profile displays all uploaded portfolio photos/videos by default; no Studio/admin navigation; media persistence remains blocked on backend/storage |
| Talent categories | PR #3 UX follow-up | Restore selectively | Additional/custom categories managed from Talent profile; feed discovery category list |
| Advanced discovery filters | PR #3 UX follow-up | Restore selectively | Stage format, maximum budget, experience level, reset behavior |
| Event creation and booking inquiry | PR #3 UX follow-up | Restore selectively | Organizer-only create event/booking; custom date picker and Indonesian Rupiah formatting |
| Booking change requests | PR #3 | Reconcile with current lifecycle | Keep request snapshot, actor, timestamp, reason, other-party response and stale-baseline detection |
| Impact review | PR #3 | Reconcile with current lifecycle | Required before final agreement when material event details change; preserve request-time baseline |
| Final agreement and implementation tracking | PR #3 | Reconcile with current agreement domain | Two-party acceptance, explicit start note, separate completion confirmations; do not reuse legacy SPK/BAP/deposit state |
| Cancellation and closure governance | PR #3 | Reconcile with current lifecycle | Cancellation request is not cancellation; preserve reasons, dispute/closure review and immutable activity history |
| Booking timeline and coordination notes | PR #3 | Restore selectively | Unified chronological history with actor/time/type; admin remains read-only where required |
| Production readiness checklist | PR #3 feature baseline | Removed per product decision | Not required in Release 1 Booking Detail; do not restore |
| Mobile Booking Detail and modal scrolling | PR #3 | Restore selectively | Viewport-constrained modal, touch scrolling, safe-area support, no horizontal overflow |
| Browser acceptance tests | PR #1 and PR #3 | Test harness restored on this branch | Run current acceptance suite after feature reconciliation; tests are not evidence of passing until executed |

## Approved business rules that supersede old preview behavior

1. Organizer and Talent negotiate and agree the quotation and payment milestones directly.
2. Organizer pays Talent directly outside SeniPanggung.id. The platform does not receive, hold, escrow, settle, refund or disburse performance funds.
3. Payment evidence is not proof of receipt. Only the assigned Talent confirms actual receipt.
4. No universal deposit percentage or automatic payment milestone is imposed.
5. Organizer and Talent independently review and sign the booking agreement. Agreement execution is separate from platform release of the executed copy.
6. Event completion requires separate Organizer and Talent confirmations.
7. Admin may facilitate and record but cannot impersonate either party, confirm payment receipt, or adjudicate a private payment dispute.
8. Standard Managed Coordination is optional, separately scoped and separately charged; it does not make the platform the principal seller or payment intermediary.
9. Old SPK/BAP/deposit/settlement/escrow/payout states must not be restored as active Release 1 payment states.
10. Talent is not allowed to create Organizer events or bookings.

## Work completed in this reconciliation branch

- Restored the Playwright configuration and the pull-request build/browser-check workflow.
- Restored the previous application acceptance test suite so that regressions and missing capabilities can be detected.
- Added the Playwright dependency and `test:e2e` script while preserving the domain `test` and `typecheck` scripts.
- No feature-rich application page has been blindly copied over the current direct-payment version.

## Validation status

- The test harness and acceptance tests are restored as source files only.
- No npm install, build, typecheck, domain test or browser test has been executed in this environment.
- Existing acceptance tests are expected to expose missing features; failures must be triaged rather than weakened or deleted.
- No migrations, paid services, external provider activation, production deployment or production data changes are authorized.

## Next restoration sequence

1. Compare the current `src/app/page.tsx` with the feature-rich branch and restore missing screens/components in small, reviewable groups.
2. Restore the Event Coordinator organization profile and Talent Studio/social/public profile features.
3. Restore discovery and event creation interactions.
4. Reconcile booking change, impact review, agreement, implementation, cancellation and closure controls with the new domain lifecycle.
5. Reconcile visual styling with the current light theme and Manrope typography.
6. Run all browser and domain tests in CI; fix implementation defects rather than removing meaningful coverage.
7. Update the requirements-to-screen-to-API-to-database-to-test traceability matrix before review.


## Latest public-profile and media work (23 December 2026)

- Updated the public Talent profile gallery to show every photo/video attached to saved portfolio works. Visibility no longer depends on the legacy Featured/selected-work list.
- Shared profile is read-only: Talent Studio heading, management tabs, add-work controls and Story management are hidden on the public route.
- Added `docs/RELEASE1_TALENT_MEDIA_STORAGE_DESIGN.md` describing private draft uploads, public published media, metadata, RLS/Storage policies, publish workflow and acceptance tests.
- Latest app code commit `d8d5ecf` passed Vercel deployment and GitHub quality gates: dependency install/audit, TypeScript typecheck, domain regression tests, production build, and Playwright browser smoke tests.
- Documentation-only media storage design commit: `23942ec`.
- Persistent upload is not implemented: portfolio media still uses browser object URLs and local React state. A separate device/session cannot reliably view those files.
- No Supabase project, buckets, policies, schema migrations, paid services, or production changes were created.

## Remaining media implementation gates

1. Obtain explicit authorization to resume physical database migrations and storage policy implementation.
2. Confirm/enable a Supabase project and environment configuration; no project currently available in the connected account.
3. Implement authenticated upload, private draft storage, publish workflow and public read-only media listing.
4. Add server-side file validation, upload quotas, moderation/processing, and RLS/Storage tests.
5. Verify shared profile from an unauthenticated browser and a second device.


## Panggung brand kit adoption — 23 December 2026

The user supplied the definitive Panggung brand kit and primary Wayang logo reference. This supersedes the previous blue/slate UI direction.

- Primary: `#4B2E0F`
- Secondary: `#B2761B`
- Accent: `#D8B46A`
- Background: `#FAF6EE`
- Highlight: `#7A1E1E`
- Display type: Cinzel
- Interface/body type: Lato
- Brand treatment: PANGGUNG wordmark, Wayang visual identity, restrained Indonesian ornamental details.
- Updated sidebar brand lockup, spotlight naming/art direction, navigation, cards, forms, public profile surfaces, and metadata to align with this system.
- The supplied logo artwork itself still needs to be added as a repository asset. The visible chat image was not available as a raw file in the connected repository workflow, so no substitute or approximation is being presented as the official logo.
- Latest UI commits: `4a50f8c` (wordmark and spotlight), `9977822` (theme harmonisation).
- Vercel preview and CI checks are queued/building for the latest commits. No production deployment or merge has been performed.
