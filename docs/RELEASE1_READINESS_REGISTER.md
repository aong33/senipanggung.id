# SeniPanggung.id Release 1 — Production Readiness Register

**Version:** 0.1  
**Status:** Working register — assessment in progress  
**Environment policy:** Non-billable only; no production operations  
**Repository branch:** `work/release1-production-readiness`

## 1. Executive assessment

**Current status: NOT PRODUCTION READY.**

The current repository is a Next.js frontend preview built primarily around illustrative data and browser-local state. It is not connected to authentication, persistent backend storage, authoritative application APIs, or active provider integrations.

The current Vercel project has a ready preview deployment and a verified custom domain, but the latest inspected deployment is a preview from a feature branch, not a production release. The project currently reports no configured environment variables. The connected Supabase account returned no visible projects.

No billable infrastructure or services may be created. No production deployment, production configuration change, destructive operation, irreversible migration, or provider activation may be performed.

## 2. Verified repository baseline

- Repository: `aong33/senipanggung.id`
- Default branch: `main`
- Working branch: `work/release1-production-readiness`
- Framework: Next.js 15.5.31 on the reconciliation branch (security patch validated by CI build; production branch not changed)
- React: 19.1.2
- TypeScript: 5.8.3
- Existing scripts: dev, build, start
- No declared test, lint, typecheck, or end-to-end scripts in package.json.
- Main UI is concentrated in `src/app/page.tsx`.
- The README previously described an obsolete escrow/deposit lifecycle and has been corrected on this working branch to reflect the approved direct-payment model and current preview limitations.

## 3. Environment and cost guardrails

| Area | Current finding | Allowed work | Prohibited without explicit approval |
|---|---|---|---|
| GitHub | Repository accessible | Inspect, document, branch-based changes, tests | Merge to main or destructive repository changes |
| Vercel | Project exists; preview deployment ready | Inspect existing preview and configuration metadata | Paid resources, production deployment, domain cutover |
| Supabase | No projects visible to connected account | Prepare schema proposals, policies, local tests | Create project, paid plan, production DB, migrations |
| Payment provider | Not activated | Provider-neutral design and test doubles | Activation, live credentials, transactions |
| E-signature | Not activated | Contract workflow and provider evaluation | Paid plan, live signing |
| Messaging/AI | Not activated | Provider-neutral interfaces and mock adapters | Paid API calls or activation |

All actions must remain non-billable. If a tool action might create a charge, subscription, resource, or usage-based commitment, stop and request approval.

## 4. Product and business-rule blockers

The codebase still contains legacy lifecycle vocabulary and assumptions such as deposit, escrow, payout, refund, BAP approval, and settlement. These must not be treated as active Release 1 policy.

Approved Release 1 principles to implement:
- Direct Organizer-to-Talent performance payments; no platform custody.
- Transfer evidence is distinct from Talent-confirmed receipt.
- One transfer per milestone.
- Split transfers for one milestone require Talent consent.
- Partial receipt does not complete a milestone.
- Payment reversal is a separate event; preserve historical confirmation.
- Reallocation and schedule amendments require mutual approval.
- Payment dispute closure requires both parties' acknowledgement.
- Agreement copy release depends on full Talent-confirmed receipt of the mutually designated milestone.
- Agreement execution is distinct from copy release.
- Both Organizer and Talent independently confirm completion.
- Reviews only after Completed.
- Managed Coordination is optional, Organizer-paid, fixed fee, and separate from performance payments. Commercial parameters remain unresolved.

## 5. Readiness workstreams

| ID | Workstream | Status | Exit evidence |
|---|---|---|---|
| R-01 | Repository and deployment baseline | In progress | Branch, build, deployment and environment inventory |
| R-02 | Business-rule reconciliation | In progress | No legacy SPK/BAP/deposit/settlement states in active booking-detail lifecycle; full UI audit still pending |
| R-02a | Isolated domain foundations | Implemented for review | Typed booking, direct-payment, agreement, completion and payment-governance modules; booking lifecycle is wired to local preview; other domains remain unconnected to API/DB |
| R-03 | UX and accessibility | Not started | Screen inventory, responsive and accessibility checks |
| R-04 | Authentication and authorization | Blocked by backend decision | Server-enforced identity, roles, ownership and session controls |
| R-05 | Persistent data model | Design only | Approved conceptual/physical mapping and reviewed migration plan |
| R-06 | Booking and quotation APIs | Not implemented | Server-authoritative lifecycle and concurrency tests |
| R-07 | Agreement and e-signature | Not implemented | Versioned agreement, signer evidence, release gate; provider/legal validation |
| R-08 | Direct payment tracking | Design only | Transfer/evidence/receipt/event model and invariant tests |
| R-09 | Completion and reviews | Not implemented | Dual confirmation and eligibility enforcement |
| R-10 | Managed Coordination | Design only | Scoped authorization, activity log and commercial decisions |
| R-11 | Security and privacy | Baseline headers added; not production ready | Browser response headers configured; RLS/access tests, secure uploads, audit, retention and threat review still pending |
| R-12 | Test automation | CI configured and executed on review branch | Latest verified run passed TypeScript, 34 domain tests, production build and 17 Playwright tests; repeat after dependency override and add API/RLS/security tests once backend exists |
| R-13 | Observability and operations | Not configured | Logs, monitoring, alerting, backups, recovery and incident runbooks |
| R-14 | Legal and compliance | Pending | Indonesian legal, privacy, electronic-signature, tax and operational review |
| R-15 | Production release | Prohibited pending approval | Explicit release consent and verified go-live checklist |

## 6. Immediate technical priorities

1. Inventory all source files, routes, components, state transitions and existing branches. Branded not-found, error and loading states plus baseline browser security headers have been added on the working branch.
2. Complete a reproducible dependency install and production build in a non-production environment; currently blocked because this execution environment cannot reach GitHub.
3. Run the new TypeScript domain test command and add CI after confirming a non-billable runner is available.
4. Reconcile the current UI's legacy SPK/BAP/deposit paths; they remain visible in the demo and are not approved Release 1 workflows.
5. Continue connecting payment schedule amendments, mutual reallocation, dispute acknowledgement, and audit-event projections to authenticated server APIs and durable storage.
6. Reconcile the detailed screen/API/security/test specifications with implementation; an API and append-only audit-event contract baseline is now documented in `docs/RELEASE1_AUDIT_EVENT_API_CONTRACT.md`.
7. Prepare backend schema and RLS as reviewable artifacts only; do not provision or migrate. The remaining legacy dark UI surfaces have received a second light-theme cleanup pass and Manrope is now loaded as the global font; browser-by-browser visual verification remains pending.

## 7. Critical acceptance gates

Production readiness cannot be declared until all are demonstrated:

- Authentication cannot be bypassed by changing a client-side role selector.
- Every private record is protected by server-side authorization and resource ownership.
- Organizer cannot confirm their own payment receipt.
- Only assigned Talent can confirm or reject receipt.
- Payment evidence cannot independently satisfy receipt conditions.
- Partial payments cannot trigger agreement-copy release.
- Reversals preserve prior events and recalculate net confirmed amounts.
- Payment adjustments and schedule changes require both parties' approval.
- Agreement copies are released only by a server-side eligibility check.
- Agreement execution records are immutable and amendments are versioned.
- Booking completion requires both parties' confirmations.
- Reviews are impossible before Completed.
- Coordination operators cannot exceed active scoped authorization.
- Platform financial records cannot represent Talent performance funds as platform-held funds.
- Storage, audit, retention, backup, restore and incident controls are tested.
- No unresolved critical/high security findings remain.
- Legal, provider and operational approvals are documented.

## 8. Approval boundaries

This readiness work does not authorize:
- Supabase project creation or paid infrastructure.
- Paid third-party subscriptions or usage.
- Live payment or e-signature provider activation.
- Production database creation or migration.
- Destructive data changes.
- Production deployment or domain cutover.
- Legal or commercial acceptance on the owner's behalf.

A separate explicit approval is required before any of these actions.

## 9. Latest non-production verification — 23 December 2026

- Reconciliation branch `feature/release1-feature-reconciliation` is the active review candidate. Its latest completed quality run before the PostCSS override passed TypeScript, all 34 domain regression tests, the Next.js production build, and all 17 Playwright Chromium browser tests.
- The corresponding Vercel feature-branch preview reached `READY`; this is not a production deployment.
- Browser acceptance tests cover the organizer workspace, responsive overflow, availability date picker, Indonesian Rupiah formatting, booking inquiry, advanced discovery filters, curated feed tabs, Booking Baru, organizer profile draft, Talent category management, portfolio uploads/public visibility, Stories/archive, role restrictions, public profile/QR, and Talent Home media posting.
- Dependency audit before the PostCSS override reported 2 findings: 1 moderate (`next` dependency path) and 1 high (`postcss` dependency path), with 0 critical. The audit showed npm only offered an automatic fix via a major Next.js upgrade to 16.5.3. The branch now adds a narrow npm override to `postcss: ^8.5.23`, the patched PostCSS release line for the reported advisory. This override is pending a fresh CI audit/build/test run; do not mark security findings resolved until that run completes.
- `package-lock.json` is not committed; CI currently uses `npm install`, so dependency resolution is not yet fully reproducible. Lockfile generation and review should be included before a production release.
- No production release, merge, database migration, paid provider activation, or Supabase project creation has occurred.

## 10. Current conclusion

The repository is a useful interactive frontend prototype, not a production-ready marketplace. The immediate focus is to make the codebase consistent with approved Release 1 policy, establish repeatable non-billable quality checks, and prepare implementation artifacts without provisioning paid services or touching production.
